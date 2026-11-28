-- First periods only: later recurring periods remain a separate workflow.
create index insurance_contracts_start_date_id_idx on public.insurance_contracts (start_date, id);

create function public.generate_due_first_invoices(scheduled_at timestamptz, batch_limit integer default 100)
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
  with due as (
    select c.* from public.insurance_contracts as c
    where c.start_date <= billing_date
      and not exists (
        select 1 from public.invoices as i where i.contract_id = c.id and i.due_date = c.start_date
      )
    order by c.start_date, c.id
    limit greatest(1, least(coalesce(batch_limit, 100), 100))
    for update of c skip locked
  )
  insert into public.invoices (
    contract_id, due_date, customer_name, customer_address, customer_email,
    customer_phone, customer_tax_id, insurance_category, insured_subject,
    policy_number, payment_cycle, amount, currency
  )
  select id, start_date, customer_name, customer_address, customer_email,
    customer_phone, customer_tax_id, insurance_category, insured_subject,
    policy_number, payment_cycle, amount, currency from due
  on conflict (contract_id, due_date) do nothing;
  get diagnostics inserted_count = row_count;
  return inserted_count;
end;
$$;
revoke all on function public.generate_due_first_invoices(timestamptz, integer) from public, anon, authenticated;
grant execute on function public.generate_due_first_invoices(timestamptz, integer) to service_role;
