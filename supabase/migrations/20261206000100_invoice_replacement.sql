-- Retain one root for every generated period and one live invoice per period.
alter table public.invoices
  add column cancelled_at timestamptz,
  add column cancelled_by uuid references auth.users(id),
  add column replaces_invoice_id uuid unique,
  drop constraint invoices_contract_due_unique,
  drop constraint invoices_status_check,
  drop constraint invoices_approval_metadata_check,
  add constraint invoices_status_check check (status in ('unapproved', 'approved', 'cancelled')),
  add constraint invoices_approval_metadata_check check (
    (status = 'unapproved' and approved_at is null and approved_by is null)
    or (status in ('approved', 'cancelled') and approved_at is not null and approved_by is not null)
  ),
  add constraint invoices_cancellation_metadata_check check (
    (status = 'cancelled' and cancelled_at is not null and cancelled_by is not null)
    or (status <> 'cancelled' and cancelled_at is null and cancelled_by is null)
  ),
  add constraint invoices_period_identity unique (id, contract_id, due_date),
  add constraint invoices_replacement_period_fkey
    foreign key (replaces_invoice_id, contract_id, due_date)
    references public.invoices(id, contract_id, due_date),
  add constraint invoices_no_self_replacement check (replaces_invoice_id is distinct from id);

create unique index invoices_root_period_unique on public.invoices(contract_id, due_date)
  where replaces_invoice_id is null;
create unique index invoices_active_period_unique on public.invoices(contract_id, due_date)
  where status <> 'cancelled';

create function public.cancel_and_replace_invoice(invoice_id uuid, expected_revision integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  saved public.invoices;
  successor uuid;
begin
  if auth.uid() is null then
    raise insufficient_privilege using message = 'Sign in to cancel an invoice';
  end if;
  if expected_revision is null or expected_revision < 0 then return jsonb_build_object('kind', 'invalid'); end if;
  select i.* into saved from public.invoices as i where i.id = $1 for update;
  if not found then return jsonb_build_object('kind', 'missing'); end if;
  if saved.status = 'cancelled' then
    select i.id into successor from public.invoices as i where i.replaces_invoice_id = saved.id;
    if successor is null then return jsonb_build_object('kind', 'unavailable'); end if;
    return jsonb_build_object('kind', 'replaced', 'replacement_id', successor);
  end if;
  if saved.status <> 'approved' then return jsonb_build_object('kind', 'not_approved'); end if;
  if saved.revision is distinct from expected_revision then return jsonb_build_object('kind', 'stale'); end if;

  update public.invoices as i set status = 'cancelled', cancelled_at = clock_timestamp(),
    cancelled_by = auth.uid(), revision = saved.revision + 1 where i.id = saved.id;
  insert into public.invoices (
    contract_id, due_date, customer_name, customer_address, customer_email, customer_phone,
    customer_tax_id, insurance_category, insured_subject, policy_number, payment_cycle,
    amount, currency, replaces_invoice_id
  ) values (
    saved.contract_id, saved.due_date, saved.customer_name, saved.customer_address, saved.customer_email,
    saved.customer_phone, saved.customer_tax_id, saved.insurance_category, saved.insured_subject,
    saved.policy_number, saved.payment_cycle, saved.amount, saved.currency, saved.id
  ) returning id into successor;
  return jsonb_build_object('kind', 'replaced', 'replacement_id', successor);
exception
  -- The exception block rolls back cancellation as well as an unsuccessful insert.
  when data_exception or integrity_constraint_violation then return jsonb_build_object('kind', 'invalid');
end;
$$;
revoke all on function public.cancel_and_replace_invoice(uuid, integer) from public, anon, authenticated;
grant execute on function public.cancel_and_replace_invoice(uuid, integer) to authenticated;

-- Approval must never reopen a cancelled historical record.
create or replace function public.approve_invoice(invoice_id uuid, expected_revision integer)
returns text language plpgsql security definer set search_path = '' as $$
declare saved public.invoices;
begin
  if auth.uid() is null then raise insufficient_privilege using message = 'Sign in to approve an invoice'; end if;
  if expected_revision is null or expected_revision < 0 then return 'invalid'; end if;
  select i.* into saved from public.invoices as i where i.id = $1 for update;
  if not found then return 'missing'; end if;
  if saved.status = 'approved' then return 'already_approved'; end if;
  if saved.status <> 'unapproved' then return 'not_approvable'; end if;
  if saved.revision is distinct from expected_revision then return 'stale'; end if;
  update public.invoices as i set status = 'approved', approved_at = clock_timestamp(),
    approved_by = auth.uid(), revision = saved.revision + 1 where i.id = saved.id;
  return 'approved';
exception when data_exception or check_violation or not_null_violation then return 'invalid';
end;
$$;

-- The two public scheduler wrappers share this function. Preserve its historical
-- term selection and locking; only remove inference of the replaced whole-period index.
do $$
declare definition text;
begin
  definition := pg_get_functiondef('contract_history.dispatch(timestamptz,integer,boolean)'::regprocedure);
  if position('on conflict (contract_id, due_date) do nothing' in definition) = 0 then
    raise exception 'Unexpected invoice dispatcher definition';
  end if;
  execute replace(definition, 'on conflict (contract_id, due_date) do nothing', 'on conflict do nothing');
end;
$$;
