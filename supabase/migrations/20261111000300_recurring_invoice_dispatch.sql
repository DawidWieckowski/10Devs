-- Keep previously issued snapshots and recover each missing billing period independently.
create function public.generate_due_invoices(scheduled_at timestamptz, batch_limit integer default 100)
returns integer language plpgsql security definer set search_path = '' as $$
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

  -- Serialize recurring batches. A later tick can retry when another batch is running.
  if not pg_try_advisory_xact_lock(20261111, 300) then
    return 0;
  end if;

  with due as (
    select c.*, period.due_date
    from public.insurance_contracts as c
    cross join lateral (
      select least(c.end_date, billing_date) as last_date,
        case c.payment_cycle when 'monthly' then 1 when 'semiannual' then 6 else 12 end as step
    ) as bounds
    cross join lateral generate_series(
      0,
      (extract(year from bounds.last_date)::integer - extract(year from c.start_date)::integer) * 12
        + extract(month from bounds.last_date)::integer - extract(month from c.start_date)::integer,
      bounds.step
    ) as months(offset_months)
    cross join lateral (
      -- Add the entire offset at once to clamp short months without drifting.
      select (c.start_date + make_interval(months => months.offset_months))::date as due_date
    ) as period
    where c.start_date <= billing_date
      and period.due_date <= bounds.last_date
      and not exists (
        select 1 from public.invoices as i where i.contract_id = c.id and i.due_date = period.due_date
      )
    order by period.due_date, c.id
    limit greatest(1, least(coalesce(batch_limit, 100), 100))
  )
  insert into public.invoices (
    contract_id, due_date, customer_name, customer_address, customer_email,
    customer_phone, customer_tax_id, insurance_category, insured_subject,
    policy_number, payment_cycle, amount, currency
  )
  select id, due_date, customer_name, customer_address, customer_email,
    customer_phone, customer_tax_id, insurance_category, insured_subject,
    policy_number, payment_cycle, amount, currency from due
  on conflict (contract_id, due_date) do nothing;

  get diagnostics inserted_count = row_count;
  return inserted_count;
end;
$$;
revoke all on function public.generate_due_invoices(timestamptz, integer) from public, anon, authenticated;
grant execute on function public.generate_due_invoices(timestamptz, integer) to service_role;
