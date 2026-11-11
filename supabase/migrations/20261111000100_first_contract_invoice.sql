-- Invoice-owned snapshots remain independent of later contract changes.
create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  contract_id uuid not null references public.insurance_contracts(id),
  due_date date not null check (due_date between date '0001-01-01' and date '9999-12-31'),
  created_at timestamptz not null default now(),
  customer_name text not null check (public.contract_text_valid(customer_name, 200, true)),
  customer_address text not null check (public.contract_text_valid(customer_address, 2000, true)),
  customer_email text check (public.contract_text_valid(customer_email, 254)),
  customer_phone text check (public.contract_text_valid(customer_phone, 100)),
  customer_tax_id text check (public.contract_text_valid(customer_tax_id, 100)),
  insurance_category text not null check (public.contract_text_valid(insurance_category, 200, true)),
  insured_subject text not null check (public.contract_text_valid(insured_subject, 2000, true)),
  policy_number text check (public.contract_text_valid(policy_number, 200)),
  payment_cycle text not null check (payment_cycle in ('monthly', 'semiannual', 'annual')),
  amount numeric not null check (amount > 0 and amount <= 9999999999.99 and scale(amount) <= 2),
  currency text not null default 'PLN' check (currency = 'PLN'),
  status text not null default 'unapproved' check (status = 'unapproved'),
  constraint invoices_contract_due_unique unique (contract_id, due_date)
);
alter table public.invoices enable row level security;
revoke all on public.invoices from public, anon, authenticated;
grant select on public.invoices to authenticated;
create policy invoices_shared_read on public.invoices for select to authenticated
  using ((select auth.uid()) is not null);

create function public.create_first_contract_invoice()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.start_date <= (current_timestamp at time zone 'Europe/Warsaw')::date then
    insert into public.invoices (
      contract_id, due_date, customer_name, customer_address, customer_email,
      customer_phone, customer_tax_id, insurance_category, insured_subject,
      policy_number, payment_cycle, amount, currency
    ) values (
      new.id, new.start_date, new.customer_name, new.customer_address, new.customer_email,
      new.customer_phone, new.customer_tax_id, new.insurance_category, new.insured_subject,
      new.policy_number, new.payment_cycle, new.amount, new.currency
    );
  end if;
  return new;
end;
$$;
revoke all on function public.create_first_contract_invoice() from public, anon, authenticated;
create trigger insurance_contract_first_invoice
  after insert on public.insurance_contracts
  for each row execute function public.create_first_contract_invoice();
