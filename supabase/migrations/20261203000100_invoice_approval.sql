-- Approval retains the reviewed snapshot and uses its existing revision lock.
alter table public.invoices
  add column approved_at timestamptz,
  add column approved_by uuid references auth.users(id),
  drop constraint invoices_status_check,
  add constraint invoices_status_check check (status in ('unapproved', 'approved')),
  add constraint invoices_approval_metadata_check check (
    (status = 'unapproved' and approved_at is null and approved_by is null)
    or (status = 'approved' and approved_at is not null and approved_by is not null)
  );

create function public.approve_invoice(invoice_id uuid, expected_revision integer)
returns text language plpgsql security definer set search_path = '' as $$
declare
  saved public.invoices;
begin
  if auth.uid() is null then
    raise insufficient_privilege using message = 'Sign in to approve an invoice';
  end if;
  if expected_revision is null or expected_revision < 0 then return 'invalid'; end if;

  -- Do not acquire contract or billing locks after this invoice lock.
  select i.* into saved from public.invoices as i where i.id = $1 for update;
  if not found then return 'missing'; end if;
  if saved.status = 'approved' then return 'already_approved'; end if;
  if saved.revision is distinct from expected_revision then return 'stale'; end if;

  update public.invoices as i set
    status = 'approved',
    approved_at = clock_timestamp(),
    approved_by = auth.uid(),
    revision = saved.revision + 1
  where i.id = saved.id;
  return 'approved';
exception
  when data_exception or check_violation or not_null_violation then return 'invalid';
end;
$$;
revoke all on function public.approve_invoice(uuid, integer) from public, anon, authenticated;
grant execute on function public.approve_invoice(uuid, integer) to authenticated;
