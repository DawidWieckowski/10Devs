# Invoice correction verification and rollout

## Scope and invariants

S-05 permits both authenticated employees to correct an unapproved invoice snapshot or explicitly replace it with the **current** contract snapshot. Manual correction changes the permitted customer, insured subject, policy and amount fields only. Regeneration also copies the current payment cycle and nullable fields. Neither operation changes invoice ID, contract ID, due date, creation time, or the number of billing periods. Values remain exact PLN decimals.

Regeneration is distinct from automatic generation: the preview deliberately uses current contract terms, even for an older invoice. Automatic generation retains S-03/S-04 period scheduling and effective-dated contract history. It skips existing periods and never overwrites corrected snapshots. A contract amended from monthly to annual can therefore retain previously generated monthly invoices; historical snapshots are not rescheduled.

Every replacement requires explicit confirmation after the exact preview and loss warning. Both invoice revision and current contract revision must match. Conflicts require a fresh preview; replays cannot overwrite a newer revision. Cancel is a link back to details and makes no write. Session-bound RPCs enforce authenticated access; direct invoice INSERT, UPDATE and DELETE remain denied to ordinary employees.

## Safe local verification

Use an isolated disposable Supabase stack. Back up retained **auth users, public tables, and contract_history** before any reset; verify that the backup and restoration include history and exact invoice snapshots. Never run synthetic-date dispatch on retained or hosted data. The correction smoke requires an empty contracts table and refuses hosted URLs before requests.

1. Apply all repository migrations to the disposable local stack and seed two confirmed local employees with `scripts/seed-local-smoke.mjs`.
2. Configure public-only local runtime bindings. Supply `SUPABASE_URL`, `SUPABASE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, both `SMOKE_EMAIL`/`SMOKE_PASSWORD` and `SMOKE_SECOND_EMAIL`/`SMOKE_SECOND_PASSWORD` pairs privately to the process. Do not commit or print keys/passwords.
3. Run `npm run build`, then `npm run smoke:invoice-corrections` with `INVOICE_CORRECTION_SMOKE_DISPOSABLE=1`. The acknowledgment authorizes synthetic global scheduled dispatch only on this empty disposable stack.
4. Run the existing invoice/contract tests, scheduled smoke, authentication smoke, contract smoke, Astro check, lint and build as required by the approved plan. Existing scheduled smoke separately requires `INVOICE_SMOKE_DISPOSABLE=1`; invoice persistence tests require `INVOICE_TEST_DISPOSABLE=1`.

The correction smoke compares the local CLI URL and both keys before mutation, proves two distinct local identities against Supabase and the built application's rendered employee UUID, then creates its tracked fixture through normal session-bound HTTP. A public-only built Worker handles employee requests; a separate scheduled-only Worker holds the scheduler credential. Global dispatch uses future monthly periods to prove corrected first/recurring records survive while later periods still appear once. Cleanup deletes only tracked invoices before their tracked contracts; contract history then cascades. No fixture auth users are deleted.

The smoke uses the installed Wrangler programmatic harness and actual built scheduled events. CLI synthetic-time URLs are not equivalent in this installed version. Local elapsed execution is not a production CPU estimate.

## Manual confirmation

Using both local accounts, open the same first and recurring invoices from the contract page. Edit exact amounts and optional fields, refresh, and confirm the other employee sees persisted values. Open regeneration, inspect every proposed field and warning, cancel, and confirm nothing changed. Then confirm a fresh preview and verify the same invoice ID, due date and billing-period count.

Keep a preview open while the other employee changes the invoice; confirmation must conflict without replacing it. Repeat with a contract amendment. Open a fresh preview and verify current terms, including cleared optional fields. Confirm, then run the scheduled verification only on the disposable stack: existing invoice IDs and corrected values must remain unchanged and later periods must follow automatic effective-date policy. Sign out and verify HTTP 401 plus a usable sign-in link. Review private/no-store and cross-origin denial evidence from the automated smoke.

Synthetic manual fixtures may contain older monthly invoice snapshots after a later annual contract amendment. This records a real historical sequence; invoice correction does not delete or reschedule these records. Remove only explicitly tracked fixtures when finished and restore retained data from the verified backup.

## Hosted rollout and rollback

This guide does not authorize hosted migration, deployment, or production writes. Before a separately authorized rollout, back up auth, public records and contract history, confirm migration history and current schema, and review the additive S-05 migration. Apply the database migration **before** deploying the app. Existing invoices receive revision zero; no invoice snapshots or billing periods should be regenerated as part of migration.

Verify the narrow authenticated correction/regeneration RPCs and shared reads; keep privileged scheduler credentials confined to the scheduled runtime. Public HTTP requests use employee sessions and the public key. Review exact preview, stale revision behavior and existing automatic-generation policy before enabling normal use.

Rollback the application only while retaining corrected snapshots, invoice revisions, history and direct-write denial. Do not reverse the migration, reset revisions, restore obsolete snapshots or delete invoices merely to roll back UI code. Disable scheduled dispatch if operational investigation requires it, retaining all data. A data restoration is a separate reviewed operation using the backup, not an automatic application rollback.

## Recorded evidence and limits

Local Phase 3 verification passed on 2026-11-29: 45 invoice tests, 33 contract tests, 6 built correction checks, 8 actual scheduled-event checks, 14 authentication checks, and 42 contract smoke checks. Build and Astro check passed (three SSR API deprecation hints); lint passed with six existing warnings. Cross-origin rejection remains enabled, and the Worker adds private, no-store headers to protected CRM responses, including framework-generated errors. The deliberate-break result and manual confirmation are recorded in the approved plan's Progress table and the final evidence below. Hosted schema compatibility, deployment and GitHub CI remain unverified until independently observed. No hosted action is part of this change.

### Final regression evidence

The staged deliberate-break check replaced the protected-response cache policy with `public`. The actual built correction smoke failed as expected. The Worker source was restored unconditionally from the index, rebuilt, and the same six checks passed. Fixture cleanup tracks the preallocated submission ID, including failures after a successful POST.

Retained local data was backed up before disposable verification and restored afterward, with exact comparison of seven contracts, four invoice snapshots and eight contract-history rows, including revision values. The user confirmed the Phase 3 guide tests on 2026-12-03, covering the two-employee workflow, conflicts, preserved identity/period after scheduling, and migration/rollback guidance. All 13 plan criteria are verified.
