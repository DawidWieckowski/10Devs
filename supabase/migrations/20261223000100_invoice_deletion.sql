-- Logical deletion retains the root and active-period uniqueness reservation.
alter table public.invoices
  drop constraint invoices_status_check,
  drop constraint invoices_approval_metadata_check,
  add constraint invoices_status_check check (status in ('unapproved', 'approved', 'cancelled', 'deleted')),
  add constraint invoices_approval_metadata_check check (
    (status in ('unapproved', 'deleted') and approved_at is null and approved_by is null)
    or (status in ('approved', 'cancelled') and approved_at is not null and approved_by is not null)
  );

create table public.invoice_lifecycle_events (
  id bigint generated always as identity primary key,
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  revision integer not null check (revision > 0),
  action text not null check (action in ('deleted', 'restored')),
  actor_id uuid not null references auth.users(id),
  occurred_at timestamptz not null default clock_timestamp(),
  unique (invoice_id, revision)
);
alter table public.invoice_lifecycle_events enable row level security;
revoke all on public.invoice_lifecycle_events from public, anon, authenticated;

create function public.set_invoice_deleted(invoice_id uuid, expected_revision integer, delete_requested boolean)
returns text language plpgsql security definer set search_path = '' as $$
declare saved public.invoices;
begin
  if auth.uid() is null then raise insufficient_privilege using message = 'Sign in to change invoice visibility'; end if;
  if expected_revision is null or expected_revision < 0 or delete_requested is null then return 'invalid'; end if;
  select i.* into saved from public.invoices i where i.id = $1 for update;
  if not found then return 'missing'; end if;
  if saved.status not in ('unapproved', 'deleted') or saved.replaces_invoice_id is not null
    or exists (select 1 from public.invoices i where i.replaces_invoice_id = saved.id)
    then return 'not_eligible'; end if;
  if delete_requested and saved.status = 'deleted' then return 'already_deleted'; end if;
  if not delete_requested and saved.status = 'unapproved' then return 'already_active'; end if;
  if saved.revision is distinct from expected_revision then return 'stale'; end if;
  update public.invoices i set status = case when delete_requested then 'deleted' else 'unapproved' end,
    revision = saved.revision + 1 where i.id = saved.id;
  insert into public.invoice_lifecycle_events(invoice_id, revision, action, actor_id)
    values (saved.id, saved.revision + 1, case when delete_requested then 'deleted' else 'restored' end, auth.uid());
  return case when delete_requested then 'deleted' else 'restored' end;
end;
$$;
revoke all on function public.set_invoice_deleted(uuid, integer, boolean) from public, anon, authenticated;
grant execute on function public.set_invoice_deleted(uuid, integer, boolean) to authenticated;
