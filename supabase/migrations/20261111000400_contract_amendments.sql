-- Preserve the terms that applied on a billing date, even when catch-up runs later.
alter table public.insurance_contracts add column revision integer not null default 0;

create schema contract_history;
revoke all on schema contract_history from public, anon, authenticated;

create table contract_history.revisions (
  contract_id uuid not null references public.insurance_contracts(id) on delete cascade,
  revision integer not null,
  effective_on date not null,
  terms public.insurance_contracts not null,
  primary key (contract_id, revision)
);
create index contract_revisions_effective_idx
  on contract_history.revisions (contract_id, effective_on, revision desc);

insert into contract_history.revisions
select c.id, 0, date '0001-01-01', c from public.insurance_contracts as c;

create function contract_history.record_initial_terms()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into contract_history.revisions values (new.id, 0, date '0001-01-01', new);
  return new;
end;
$$;

create trigger record_initial_contract_terms
after insert on public.insurance_contracts
for each row execute function contract_history.record_initial_terms();

create function public.match_contract_submission(submission uuid, terms jsonb)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.insurance_contracts as c
    join contract_history.revisions as r on r.contract_id = c.id and r.revision = 0
    cross join lateral jsonb_populate_record(null::public.insurance_contracts, $2) as submitted
    where c.submission_id = $1
      and c.created_by = auth.uid()
      and row((r.terms).customer_name, (r.terms).customer_address, (r.terms).customer_email, (r.terms).customer_phone, (r.terms).customer_tax_id, (r.terms).insurance_category, (r.terms).insured_subject, (r.terms).policy_number, (r.terms).payment_cycle, (r.terms).amount, (r.terms).start_date, (r.terms).end_date)
        is not distinct from row(submitted.customer_name, submitted.customer_address, submitted.customer_email, submitted.customer_phone, submitted.customer_tax_id, submitted.insurance_category, submitted.insured_subject, submitted.policy_number, submitted.payment_cycle, submitted.amount, submitted.start_date, submitted.end_date)
  );
$$;
revoke all on function public.match_contract_submission(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.match_contract_submission(uuid, jsonb) to authenticated;

create function public.amend_contract(contract_id uuid, expected_revision integer, terms jsonb)
returns text language plpgsql security definer set search_path = '' as $$
declare
  saved public.insurance_contracts;
  proposed public.insurance_contracts;
  save_date date;
  editable_fields constant text[] := array[
    'customer_name', 'customer_address', 'customer_email', 'customer_phone', 'customer_tax_id', 'insurance_category', 'insured_subject', 'policy_number', 'payment_cycle', 'amount', 'start_date', 'end_date'
  ];
begin
  if auth.uid() is null then
    raise insufficient_privilege using message = 'Sign in to amend a contract';
  end if;

  if jsonb_typeof(terms) is distinct from 'object'
    or not (terms ?& editable_fields)
    or terms - editable_fields <> '{}'::jsonb
    or jsonb_typeof(terms->'amount') is distinct from 'string'
    or terms->>'amount' !~ '^[0-9]{1,10}\.[0-9]{2}$'
    or exists (
      select 1 from jsonb_each(terms) as field where jsonb_typeof(field.value) not in ('string', 'null')
    )
  then
    return 'invalid';
  end if;

  perform pg_advisory_xact_lock(20261111, 300);
  save_date := (clock_timestamp() at time zone 'Europe/Warsaw')::date;
  select c.* into saved from public.insurance_contracts as c where c.id = $1 for update;
  if not found then return 'missing'; end if;
  if saved.revision is distinct from expected_revision then return 'stale'; end if;

  proposed := jsonb_populate_record(saved, terms);
  if proposed.start_date <> saved.start_date and (
    least(proposed.start_date, saved.start_date) <= save_date
    or exists (select 1 from public.invoices as i where i.contract_id = saved.id)
  ) then
    return 'start_locked';
  end if;
  if proposed is not distinct from saved then return 'saved'; end if;

  update public.insurance_contracts as c set
    customer_name = proposed.customer_name,
    customer_address = proposed.customer_address,
    customer_email = proposed.customer_email,
    customer_phone = proposed.customer_phone,
    customer_tax_id = proposed.customer_tax_id,
    insurance_category = proposed.insurance_category,
    insured_subject = proposed.insured_subject,
    policy_number = proposed.policy_number,
    payment_cycle = proposed.payment_cycle,
    amount = proposed.amount,
    start_date = proposed.start_date,
    end_date = proposed.end_date,
    revision = saved.revision + 1
  where c.id = saved.id
  returning c.* into proposed;

  insert into contract_history.revisions values (proposed.id, proposed.revision, save_date + 1, proposed);
  return 'saved';
exception
  when data_exception or check_violation or not_null_violation then return 'invalid';
end;
$$;
revoke all on function public.amend_contract(uuid, integer, jsonb) from public, anon, authenticated;
grant execute on function public.amend_contract(uuid, integer, jsonb) to authenticated;

create function contract_history.dispatch(scheduled_at timestamptz, batch_limit integer, first_only boolean)
returns integer language plpgsql set search_path = '' as $$
declare
  billing_date date;
  inserted_count integer;
begin
  if scheduled_at is null or not isfinite(scheduled_at) then
    raise exception 'A finite scheduled timestamp is required' using errcode = '22023';
  end if;
  billing_date := (scheduled_at at time zone 'Europe/Warsaw')::date;
  if billing_date not between date '0001-01-01' and date '9999-12-31' then
    raise exception 'Scheduled date is outside the supported range' using errcode = '22023';
  end if;

  if first_only then
    -- Legacy first-period callers expect simultaneous batches to drain work.
    perform pg_advisory_xact_lock(20261111, 300);
  elsif not pg_try_advisory_xact_lock(20261111, 300) then
    return 0;
  end if;

  with latest_per_day as (
    select distinct on (r.contract_id, r.effective_on) r.*
    from contract_history.revisions as r
    where r.effective_on <= billing_date
    order by r.contract_id, r.effective_on, r.revision desc
  ), windows as (
    select r.*, lead(r.effective_on) over (partition by r.contract_id order by r.effective_on) as next_on
    from latest_per_day as r
  ), due as (
    select w.contract_id, w.terms, period.due_date
    from windows as w
    cross join lateral (
      select greatest((w.terms).start_date, w.effective_on) as first_date,
        least((w.terms).end_date, billing_date, w.next_on - 1) as last_date,
        case (w.terms).payment_cycle when 'monthly' then 1 when 'semiannual' then 6 else 12 end as step
    ) as bounds
    cross join lateral (
      select
        (extract(year from bounds.first_date)::integer - extract(year from (w.terms).start_date)::integer) * 12
          + extract(month from bounds.first_date)::integer - extract(month from (w.terms).start_date)::integer as first_month,
        (extract(year from bounds.last_date)::integer - extract(year from (w.terms).start_date)::integer) * 12
          + extract(month from bounds.last_date)::integer - extract(month from (w.terms).start_date)::integer as last_month
    ) as offsets
    cross join lateral generate_series(
      offsets.first_month / bounds.step * bounds.step,
      case when first_only then least(0, offsets.last_month) else offsets.last_month end,
      bounds.step
    ) as months(offset_months)
    cross join lateral (
      select ((w.terms).start_date + make_interval(months => months.offset_months))::date as due_date
    ) as period
    where period.due_date between bounds.first_date and bounds.last_date
      and not exists (
        select 1 from public.invoices as i where i.contract_id = w.contract_id and i.due_date = period.due_date
      )
    order by period.due_date, w.contract_id
    limit greatest(1, least(coalesce(batch_limit, 100), 100))
  )
  insert into public.invoices (
    contract_id, due_date, customer_name, customer_address, customer_email,
    customer_phone, customer_tax_id, insurance_category, insured_subject,
    policy_number, payment_cycle, amount, currency
  )
  select d.contract_id, d.due_date, (d.terms).customer_name, (d.terms).customer_address, (d.terms).customer_email,
    (d.terms).customer_phone, (d.terms).customer_tax_id, (d.terms).insurance_category, (d.terms).insured_subject,
    (d.terms).policy_number, (d.terms).payment_cycle, (d.terms).amount, (d.terms).currency
  from due as d
  on conflict (contract_id, due_date) do nothing;

  get diagnostics inserted_count = row_count;
  return inserted_count;
end;
$$;

create or replace function public.generate_due_invoices(scheduled_at timestamptz, batch_limit integer default 100)
returns integer language sql security definer set search_path = '' as $$
  select contract_history.dispatch(scheduled_at, batch_limit, false);
$$;

create or replace function public.generate_due_first_invoices(scheduled_at timestamptz, batch_limit integer default 100)
returns integer language sql security definer set search_path = '' as $$
  select contract_history.dispatch(scheduled_at, batch_limit, true);
$$;
