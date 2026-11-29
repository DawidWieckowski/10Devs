-- Keep invoice identity and billing context fixed while corrections use one revision.
alter table public.invoices add column revision integer not null default 0;

create function public.edit_unapproved_invoice(invoice_id uuid, expected_revision integer, fields jsonb)
returns text language plpgsql security definer set search_path = '' as $$
declare
  saved public.invoices;
  proposed public.invoices;
  editable_fields constant text[] := array[
    'customer_name', 'customer_address', 'customer_email', 'customer_phone', 'customer_tax_id',
    'insurance_category', 'insured_subject', 'policy_number', 'amount'
  ];
begin
  if auth.uid() is null then
    raise insufficient_privilege using message = 'Sign in to correct an invoice';
  end if;
  if expected_revision is null or expected_revision < 0 then return 'invalid'; end if;
  if jsonb_typeof(fields) is distinct from 'object' then return 'invalid'; end if;
  if not (fields ?& editable_fields)
    or fields - editable_fields <> '{}'::jsonb
    or jsonb_typeof(fields->'amount') is distinct from 'string'
    or fields->>'amount' !~ '^[0-9]{1,10}\.[0-9]{2}$'
    or exists (select 1 from jsonb_each(fields) as field where jsonb_typeof(field.value) not in ('string', 'null'))
  then return 'invalid'; end if;

  select i.* into saved from public.invoices as i where i.id = $1 for update;
  if not found then return 'missing'; end if;
  if saved.status <> 'unapproved' then return 'not_editable'; end if;
  if saved.revision is distinct from expected_revision then return 'stale'; end if;

  proposed := jsonb_populate_record(saved, fields);
  if proposed.customer_email is not null
    and proposed.customer_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
  then return 'invalid'; end if;
  if proposed is not distinct from saved then return 'saved'; end if;

  update public.invoices as i set
    customer_name = proposed.customer_name,
    customer_address = proposed.customer_address,
    customer_email = proposed.customer_email,
    customer_phone = proposed.customer_phone,
    customer_tax_id = proposed.customer_tax_id,
    insurance_category = proposed.insurance_category,
    insured_subject = proposed.insured_subject,
    policy_number = proposed.policy_number,
    amount = proposed.amount,
    revision = saved.revision + 1
  where i.id = saved.id;
  return 'saved';
exception
  when data_exception or check_violation or not_null_violation then return 'invalid';
end;
$$;
revoke all on function public.edit_unapproved_invoice(uuid, integer, jsonb) from public, anon, authenticated;
grant execute on function public.edit_unapproved_invoice(uuid, integer, jsonb) to authenticated;

create function public.regenerate_unapproved_invoice(invoice_id uuid, expected_revision integer, expected_contract_revision integer)
returns text language plpgsql security definer set search_path = '' as $$
declare
  saved public.invoices;
  contract public.insurance_contracts;
  linked_contract uuid;
begin
  if auth.uid() is null then
    raise insufficient_privilege using message = 'Sign in to regenerate an invoice';
  end if;
  if expected_revision is null or expected_revision < 0
    or expected_contract_revision is null or expected_contract_revision < 0
  then return 'invalid'; end if;

  -- Match the amendment/dispatcher order; never hold an invoice lock while
  -- waiting for the shared billing lock or linked contract row.
  perform pg_advisory_xact_lock(20261111, 300);
  select i.contract_id into linked_contract from public.invoices as i where i.id = $1;
  if not found then return 'missing'; end if;
  select c.* into contract from public.insurance_contracts as c where c.id = linked_contract for update;
  if not found then return 'missing'; end if;
  select i.* into saved from public.invoices as i where i.id = $1 for update;
  if not found or saved.contract_id <> contract.id then return 'missing'; end if;
  if saved.status <> 'unapproved' then return 'not_editable'; end if;
  if saved.revision is distinct from expected_revision
    or contract.revision is distinct from expected_contract_revision
  then return 'stale'; end if;

  if row(saved.customer_name, saved.customer_address, saved.customer_email, saved.customer_phone,
      saved.customer_tax_id, saved.insurance_category, saved.insured_subject, saved.policy_number,
      saved.payment_cycle, saved.amount, saved.currency)
    is not distinct from row(contract.customer_name, contract.customer_address, contract.customer_email,
      contract.customer_phone, contract.customer_tax_id, contract.insurance_category,
      contract.insured_subject, contract.policy_number, contract.payment_cycle, contract.amount, contract.currency)
  then return 'saved'; end if;

  update public.invoices as i set
    customer_name = contract.customer_name,
    customer_address = contract.customer_address,
    customer_email = contract.customer_email,
    customer_phone = contract.customer_phone,
    customer_tax_id = contract.customer_tax_id,
    insurance_category = contract.insurance_category,
    insured_subject = contract.insured_subject,
    policy_number = contract.policy_number,
    payment_cycle = contract.payment_cycle,
    amount = contract.amount,
    currency = contract.currency,
    revision = saved.revision + 1
  where i.id = saved.id;
  return 'saved';
exception
  when data_exception or check_violation or not_null_violation then return 'invalid';
end;
$$;
revoke all on function public.regenerate_unapproved_invoice(uuid, integer, integer) from public, anon, authenticated;
grant execute on function public.regenerate_unapproved_invoice(uuid, integer, integer) to authenticated;
