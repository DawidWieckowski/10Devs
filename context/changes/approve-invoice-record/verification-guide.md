# Invoice approval verification and rollout

## Scope and invariants

S-06 lets either authenticated employee review an existing saved invoice and explicitly approve that snapshot. The database supplies the approving employee UUID and server timestamp. Approval changes status, attribution and revision only; invoice ID, contract link, due date, creation time, amount and business snapshot remain unchanged. The UI shows the employee UUID reference without querying private account emails.

A correction or regeneration after review makes an unapproved confirmation stale. A contract amendment alone does not invalidate review of the independent saved invoice. Repeated or competing approval returns the existing approved result without replacing its snapshot, incrementing revision again, or changing the original actor/time. Approved records reject the S-05 edit/regeneration operations, including previously opened forms. S-06 has no unapprove, cancellation or replacement operation; those remain outside this slice.

Automatic generation remains independent of approval status. Existing periods are retained, and later due periods are created as unapproved with null approval metadata. Approval does not reschedule periods, regenerate saved invoices or block catch-up processing.

## Safe local verification

Use an empty disposable local Supabase stack. Before any reset, back up retained auth users, public tables and contract_history, including approval metadata, then verify exact restoration afterward. Synthetic-date scheduling dispatch is global and must never run against retained or hosted records.

1. Apply repository migrations to the disposable local stack and provision two confirmed employees using scripts/seed-local-smoke.mjs.
2. Supply local SUPABASE_URL, SUPABASE_KEY, SUPABASE_SERVICE_ROLE_KEY and both SMOKE_EMAIL/SMOKE_PASSWORD account pairs privately through process bindings. Do not print or commit values.
3. Run npm run build, then npm run smoke:invoice-approvals with INVOICE_APPROVAL_SMOKE_DISPOSABLE=1. The acknowledgment permits synthetic global scheduling only on the verified empty disposable stack.
4. Run all plan gates: invoice/contract tests, correction/scheduling/authentication/contract smoke, Astro check, lint and build. Existing tests and smokes retain their own disposable acknowledgments.

The approval smoke compares local CLI URL and both keys, confirms an empty contracts baseline, and verifies two distinct local sessions by JWT issuer, Supabase user UUID and the built app's rendered UUID before fixture writes. A public-only built Worker serves employee requests; a separate scheduler harness holds the privileged scheduled binding. Requests use manual redirects so response assertions do not silently follow successful writes. Cleanup finds the actual preallocated submission ID even when POST response validation fails, deletes tracked invoices before contracts and lets private history cascade. Fixture auth accounts are retained.

The smoke exercises actual built Wrangler scheduled events. It covers first/recurring navigation, exact saved review, Cancel, correction/regeneration freshness conflicts, competing and repeated approvals, immutable attribution, shared read-only displays, blocked old mutations, anonymous/cross-origin/forged-attribution denial and private no-store responses. Subsequent synthetic periods prove approved snapshots survive unchanged while later unapproved records appear once. Local elapsed duration is not a production performance estimate.

## Manual confirmation

Use both local employees. Open first and recurring invoice details, choose Review approval, check every saved field and the read-only warning, then Cancel and confirm no change. Keep a review open while the other employee corrects the invoice; confirmation must conflict and require a fresh review. Repeat with regeneration.

Open a fresh review, confirm, then refresh both accounts and contract/invoice displays. Verify Approved status, explicit UTC timestamp and original employee reference. Edit/regeneration actions must be absent; old forms must reject saving. Revisit approval through Back/reload and confirm no approval form remains. Repeated approval must preserve the original row and attribution.

Review the built scheduling evidence for unchanged approved IDs, due dates, snapshots, revisions and attribution, plus new unapproved later periods. Do not manually trigger synthetic dates against restored records. Review the migration and rollback guidance below. The parent records actual automated results and human confirmations in the plan's Progress table.

## Hosted rollout and retained-data rollback

This guide does not authorize hosted writes or deployment. For a separately authorized rollout, back up auth, public and contract_history, check migration history and schema compatibility, then apply the additive S-06 migration before the new application. Existing unapproved invoices keep their values and revisions and receive null approved_at/approved_by. The constraint permits only consistent status/metadata pairs, and the approval RPC derives attribution from the authenticated session and database clock.

Keep direct employee invoice writes denied and expose only the narrow authenticated RPC. Public request handlers use employee sessions and the public key. Privileged scheduler credentials remain outside employee request bindings. Verify the approval review, stale/retry semantics and unchanged automatic generation before normal use.

Rollback the application only while retaining invoice status, approval metadata, revisions, snapshots and history. Do not drop columns, reset approved records, clear attribution, replace snapshots or remove invoices to roll back UI code. The previous application may not display approval accurately; returning to it is an operational fallback, not an instruction to reopen approved records. Existing database status guards must continue to reject corrections. Disable scheduled dispatch only if an investigation requires it, retaining all data. Data restoration is a separate reviewed action using a verified backup.

## Evidence and limits

Local Phase 3 automated verification passed on 2026-12-06. The user confirmed the Phase 3 scheduling evidence and rollout guide on 2026-12-06; all 13 plan criteria are verified. Hosted schema compatibility, deployment, remote GitHub CI and production performance remain unverified until separately observed. No hosted action is included in this change.

### Automated results — 2026-12-06

| Gate                               | Result                                               |
| ---------------------------------- | ---------------------------------------------------- |
| Invoice regression suite           | 61/61 pass, no skipped tests                         |
| Contract regression suite          | 33/33 pass, no skipped tests                         |
| Actual built approval smoke        | 9/9 checks pass                                      |
| Actual built correction smoke      | 6/6 checks pass                                      |
| Actual built scheduled-event smoke | 8/8 checks pass                                      |
| Authentication smoke               | 14/14 checks pass                                    |
| Shared contract smoke              | 42/42 checks pass                                    |
| Build                              | Pass                                                 |
| Astro check                        | Zero errors/warnings; four SSR API deprecation hints |
| Lint and dashboard contract check  | Zero errors; six existing non-blocking warnings      |

The read-only phase reviewer reported no actionable findings. The staged deliberate-break check removed the approval smoke disposable-acknowledgment guard. Its refusal regression failed with an assertion as expected; source was restored unconditionally from the index, then all ten refusal tests passed. The broken run used fake keys and could not reach fixture creation.

Phase 2 manual checks were confirmed on 2026-12-06. The actual built Phase 3 events proved first/recurring approved records retain their IDs, due dates, business snapshots, revisions and original approval attribution. Subsequent periods were created once as unapproved with null attribution; contract amendment did not replace the independently reviewed saved invoice.

After disposable verification, the fresh pre-Phase-3 backup of auth, public and contract_history was restored. Exact comparison passed for seven contracts, four invoices and nine history rows, including revisions and approval metadata. No retained record changed during these gates.
