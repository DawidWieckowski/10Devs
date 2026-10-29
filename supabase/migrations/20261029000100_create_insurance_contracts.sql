-- Keep numeric unscaled: numeric(12,2) rounds before constraints can reject precision.
create function public.contract_text_valid(value text, maximum integer, required boolean default false)
returns boolean language sql immutable set search_path = '' as $$
  select case when value is null then not required else
    char_length(value) between 1 and maximum
    and value = regexp_replace(value, '^[[:space:]]+|[[:space:]]+$', '', 'g') end;
$$;

create table public.insurance_contracts (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null unique,
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  policy_number text check (public.contract_text_valid(policy_number, 200)),
  customer_name text not null check (public.contract_text_valid(customer_name, 200, true)),
  customer_address text not null check (public.contract_text_valid(customer_address, 2000, true)),
  customer_email text check (public.contract_text_valid(customer_email, 254) and (customer_email is null or customer_email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$')),
  customer_phone text check (public.contract_text_valid(customer_phone, 100)),
  customer_tax_id text check (public.contract_text_valid(customer_tax_id, 100)),
  insurance_category text not null check (public.contract_text_valid(insurance_category, 200, true)),
  insured_subject text not null check (public.contract_text_valid(insured_subject, 2000, true)),
  amount numeric not null check (amount > 0 and amount <= 9999999999.99 and scale(amount) <= 2),
  currency text not null default 'PLN' check (currency = 'PLN'),
  start_date date not null check (start_date between date '0001-01-01' and date '9999-12-31'),
  end_date date not null check (end_date between date '0001-01-01' and date '9999-12-31'),
  payment_cycle text not null check (payment_cycle in ('monthly', 'semiannual', 'annual')),
  constraint insurance_contracts_date_order check (end_date >= start_date)
);

create index insurance_contracts_created_at_id_idx on public.insurance_contracts (created_at desc, id desc);
alter table public.insurance_contracts enable row level security;
revoke all on public.insurance_contracts from public, anon, authenticated;
grant select on public.insurance_contracts to authenticated;
grant insert (submission_id, created_by, policy_number, customer_name, customer_address, customer_email, customer_phone, customer_tax_id, insurance_category, insured_subject, amount, currency, start_date, end_date, payment_cycle) on public.insurance_contracts to authenticated;
create policy insurance_contracts_shared_read on public.insurance_contracts for select to authenticated using ((select auth.uid()) is not null);
create policy insurance_contracts_employee_insert on public.insurance_contracts for insert to authenticated with check (created_by = (select auth.uid()));
