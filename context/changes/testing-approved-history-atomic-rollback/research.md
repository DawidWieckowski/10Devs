---
date: 2026-12-13T21:36:25.8359250+01:00
researcher: Codex
git_commit: ad4b7f8104fea5a42863a8d4009843408470d0eb
branch: orchestrator/m3l4-e2e/phase-two-research
repository: 10Devs
topic: Phase 2 approved invoice history and atomic replacement rollback
tags: [research, invoices, persistence, rollback]
status: complete
last_updated: 2026-12-13
last_updated_by: Codex
---

# Research: approved invoice history and atomic rollback

## Research Question

Which existing assertions protect canonical Phase 2/R1/R4, what concrete gaps remain, and what is the cheapest safe way to prove replacement after amendment preserves the approved snapshot and a failure after cancellation leaves the complete fixture state unchanged?

## Summary

On the inspected `ad4b7f8` path, cancellation copies the locked approved invoice, not current contract terms. The human explicitly chose that behavior in S-07. Regeneration is a different operation: S-05 intentionally copies the current contract into an unapproved invoice. PRD FR-003/006/008 and these decisions are the business authority, not the current SQL assignments (`context/archive/2026-12-06-cancel-and-replace-approved-invoice/plan.md:17`, `:103`; `context/archive/2026-11-29-correct-unapproved-invoice/plan.md:13`, `:37`).

Existing persistence coverage already contains both a strong approved-snapshot replacement case and a genuine successor-insert failure rollback case. The bounded recommendation is to strengthen those two cases, not add parallel rollback tests or a browser layer (`tests/invoices/persistence.test.mjs:1091`, `:1208`). No tests or services were run during this research; assertion descriptions below report source inspection, not fresh green results.

## Detailed Findings

### Domain contract and real path

| Stage | Exact source anchor | Observed responsibility |
| --- | --- | --- |
| Amendment POST | `src/pages/api/contracts/[id].ts:6` → `src/lib/contracts/http.ts:136` (`submitAmendment`) → `src/lib/contracts/repository.ts:62` (`amendContract`) | Session/form boundary, validated amendment and RPC call; error rewrites are separate from persistence proof. |
| Amendment transaction | `supabase/migrations/20261111000400_contract_amendments.sql:48` (`public.amend_contract`) | Authentication and strict terms; advisory lock at :74, Warsaw save date at :75, contract row lock at :76, revision/start-date guards at :78–85. |
| Current terms and history | Same migration :89–106 | Updates current contract/revision, then appends the effective-next-day revision. Initial history is seeded at :20–30; private typed history table is :7–15. |
| Invoice manual correction | `supabase/migrations/20261129000100_invoice_corrections.sql:4` (`edit_unapproved_invoice`) | Nine editable customer/subject/policy/amount fields; cycle, currency, dates and identity are not direct-edit fields (:9–12, :26–47). |
| Approval | `src/lib/invoices/repository.ts:144` (`approveInvoice`); `supabase/migrations/20261206000100_invoice_replacement.sql:70` (`public.approve_invoice`) | Invoice-local row/revision transition; original approver/time become retained metadata. S-06 requires a saved-snapshot review independent of later contract amendment (`context/archive/2026-12-03-approve-invoice-record/plan.md:13`, `:37`). |
| Replacement POST | `src/pages/api/invoices/[id]/replace.ts:5` → `src/lib/invoices/http.ts:334` (`submitInvoiceReplacement`) → `src/lib/invoices/repository.ts:176` (`cancelAndReplaceInvoice`) | Sends invoice ID and reviewed invoice revision, not client snapshot fields or a contract revision. RPC invocation is repository :183–186. |
| Replacement transaction | `supabase/migrations/20261206000100_invoice_replacement.sql:29` (`public.cancel_and_replace_invoice`) | Locks invoice at :39; checks approved/revision at :46–47; updates cancellation at :49–50; inserts successor from `saved` at :51–59; handles data/integrity errors in the same exception block at :61–63. |
| Identity/history constraints | Replacement migration :2–27 | Cancelled/approval metadata pairing, same-period predecessor FK, one root/active period and one successor per predecessor. These constraints remain real in the proposed tests. |
| Deliberate regeneration | Corrections migration :57 (`regenerate_unapproved_invoice`), :73–105 | Reads current contract under its established locks and copies it into an unapproved invoice while preserving invoice identity. This is not the S-07 cancellation oracle. |

For successful cancellation, the original retains its ID, contract, due date, creation time, business fields and original approval attribution. Its allowed changes are status, revision and cancellation actor/time. The successor has a fresh identity, the same contract/due date, a predecessor link, approved-snapshot business fields, unapproved status/revision zero and null approval/cancellation metadata (replacement SQL :49–59; existing assertions :1114–1129). This describes the inspected transition and accepted S-07 contract, not unrestricted history immutability under operator SQL.

### Existing assertions to reuse

| Existing case / anchor | What the actual assertions establish | Limit relevant to Phase 2 |
| --- | --- | --- |
| `all cycles create one exact historical same-day snapshot with shared access`, persistence :115–132 | Initial snapshot fields equal authored input; a later privileged current-row update leaves the saved invoice equal. | Direct update is not the full amendment→approved replacement path. |
| `amendment preserves due-today terms and uses new terms for later dates`, :372–421; historical backlog case :424 | Real amendment, historical/current amount distinction, due-date selection, no-op/stale handling and schedule anchors. | Amount/schedule-focused; no approved replacement in these cases. Retain rather than expand Phase 3 races. |
| `regeneration copies current amended terms including cycle and nulls while retaining original invoice identity`, :700–765 | Changed current terms, cycle/nulls, exact business-field comparison, identity preservation, related history/other-invoice equality and no-op regeneration. | Intentionally proves current-contract regeneration, not approved-snapshot replacement. |
| `approval records authenticated attribution once and preserves the exact shared snapshot and related data`, :848–891 | Actor/time/revision, other invoice and contract/history equality, repeated approval preservation and denied edits. | Reuse as approval regression; no need to duplicate it in a new test. |
| `approval and regeneration serialize and contract amendment alone does not invalidate saved invoice approval`, :1006–1057 | Includes an amendment followed by approval of the unchanged saved invoice (:1030–1045). | That deterministic amendment facet checks amount; it does not cancel/replace the amended contract's approved invoice. |
| `cancellation atomically copies the reviewed approved snapshot and preserves history across retries`, :1091–1156 | Manual name/amount differ from contract; cancelled row preserves every captured approved field except four allowed changes; successor identity/period/link, null metadata and snapshot equality; contract/history unchanged; retained denial/retry/scheduler assertions. | No real amendment in this fixture. Expected successor fields are read from the approved row, so add an independently authored business vector and deliberately distinct amended current terms. |
| `failed successor insertion rolls cancellation back and preserves the approved snapshot`, :1208–1224 | A real BEFORE INSERT trigger raises `check_violation` for replacements; RPC returns invalid; complete projected approved row is equal afterward; contract invoice count stays one. | This is already post-update SQL rollback coverage, not prevalidation. It lacks a positive post-update witness, amendment fixture, full current-contract/history/sibling-invoice snapshot, and an error-checked explicit orphan query. The broad fixed-name trigger can affect unrelated replacement fixtures. |
| `injected invoice failure rolls back the authenticated contract insert`, :209–253 | Real first-invoice trigger failure and absent contract/invoice within a transaction-local SQL fixture. | Different operation; retain it, do not claim it proves cancellation rollback. |
| Contract persistence, `editable copy saves independently once...`, `tests/contracts/persistence.test.mjs:244` | Independent copied contract/source invoice behavior. | Separate copy-contract domain; regression reuse only. |

`invoiceSql` at :522–552 binds direct SQL to an API-created actor in the selected database. `contractAndHistory` at :554–563 observes contract/history but parses JSON and does not include invoices. Reuse the SQL transport; supplement with a narrow raw canonical-text observer rather than changing the shared helper's return contract.

Boundary/UI inventory: HTTP replacement cases at `tests/invoices/http.test.ts:365` and :395 validate strict confirmation, revision forwarding, statuses and saved-snapshot review using callbacks; presentation :133 covers displayed retained metadata. `scripts/smoke-invoice-replacements.mjs:170–265` uses real built routes, persisted snapshot/attribution, history, correction/regeneration and scheduler checks, but does not amend this replacement fixture or inject transaction failure. `scripts/smoke-invoice-approvals.mjs:289–324` does amend the contract and retains the approved amount/other invoice. `tests/e2e/replacement-ui.spec.ts:6–54` proves rendered review/Back/confirm/history navigation, not full persisted transaction state. Reuse these unchanged; add no browser scenario for R1/R4.

### Independent oracle and remaining gaps

Before issuing writes, author three distinguishable inputs: creation terms C, manually corrected approved business vector A, and amended current contract B. A must cover the nine editable fields explicitly, plus the creation cycle and PLN; B must deliberately differ in mutable snapshot fields, including cycle and non-null→null optional values. Currency remains PLN, and manual correction must not invent a cycle edit (S-05 contract :53–55; corrections SQL :9–12).

Sequence: create C and a known sibling period; manually edit to literal A; approve as employee A; amend to literal B as employee B; verify A survived amendment; capture the pre-cancellation baseline; cancel as employee B. Expect the successor to equal authored A, not C or B. Capture generated IDs/timestamps only as observations after first checking the authored fixture; retain original approval metadata exactly. Do not construct expected business values from the successor, `replacementInvoice`, production SQL or a production field allowlist.

The full fixture oracle comprises the complete current contract row, ordered history rows (including composite terms), the complete ordered related invoice set and rows linking to the target predecessor. Use direct SQL canonical JSON text with deterministic ordering; preserve exact decimal text and do not round-trip nested numeric values through JS numbers. On rollback, compare this baseline byte-for-byte before cleanup and assert explicit absence of a successor/orphan. On success, preserve contract/history/siblings and permit only the original's named cancellation changes plus one independently checked successor.

### Proposed failure seam and feasibility limits

Extend the existing :1208 case. Use generated unique object names and a predicate matching only the fixture predecessor. Its BEFORE INSERT trigger should first read the predecessor and require the cancelled status, expected revision increment and cancellation actor/time already visible in that transaction. Only then advance a test-only sequence witness and raise `check_violation`, which the existing RPC catches. A separate observer must see the advanced witness and exact unchanged business baseline after the RPC returns; an invalid result alone is insufficient.

This proposal relies on PostgreSQL sequence advancement surviving transaction rollback. That property and helper permissions must be demonstrated on the fresh owned target before accepting the witness; no SQL was installed or executed here. Observe `is_called` alongside `last_value`, and use a prevalidation-invalid negative control; a sequence's default value alone cannot prove execution. A missing witness, wrong error, invalid DDL or prevalidation rejection is a failed setup/proof, not R4 coverage. Keep the witness outside the business snapshot and drop its trigger/function/sequence in asserted `finally` cleanup, including partial setup. Verify catalog absence and data cleanup; serialize this fault fixture on the owned database. Do not wrap the entire experiment in an outer rollback and compare state only afterward—that would hide partial commits.

Meaningful later sensitivity: install a valid disposable-only function mutant that copies B instead of A for R1; for R4 move cancellation outside an inner insert exception block so the insert error returns invalid while cancellation persists. Validate SQL creation/signature/permissions first; require the intended business equality assertion to fail with the witness reached. Save and restore exact `pg_get_functiondef` text/hash in `finally`, retain repository migration hashes unchanged, clean mutant fixture residue, then rerun the restored case green. These are proposals, not executed results.

## Architecture Insights

Persistence integration is the cheapest adequate layer. Reuse the existing Node runner, real SDK/RPC/database and test file; no production fault hook, new framework, browser or hosted service is needed. The current persistence setup requires loopback keys, explicit disposable acknowledgement and an empty contract database (:19–30, :77–91), but these alone do not prove container ownership. Future setup must separately verify labels/network/API port and explicitly point `INVOICE_TEST_SUPABASE_CONFIG` at a temp config for the owned project, never the default retained project (:522–547).

Reuse the reviewed stdlib-only `tests/e2e/local-stack.mjs` as infrastructure, not its E2E suite: fresh labelled backend/network, migrations, public signup disabled and no working mail service. Its generated `.env.e2e` must be loaded into the test process without printing secrets. Supply a temporary matching project-id config for direct SQL and the explicit invoice disposable flag. Root runtime files stay intact; no retained reset or source/config edit is authorized now.

## Code References

The path and coverage tables above are the inspected anchors. Canonical scope: `context/foundation/test-plan.md` §2 R1/R4, §3 Phase 2, §5 gates and §6.2. Existing scheduler, concurrency, retry and UI cases are regression assets, not proposed new Phase 2 proofs.

## Historical Context

Supported decisions: PRD existing invoices survive amendment (FR-003/Business Logic); S-05 current-contract regeneration; S-06 saved-snapshot approval; S-07 human-approved saved-snapshot cancellation. S-04's effective-next-day historical scheduling policy remains unchanged (`context/changes/amend-contract-future-invoices/plan.md:17`). Historical pass counts in those documents were not revalidated today and are not this research's results.

## Related Research

`context/changes/testing-phase-one-coverage-reconciliation/research.md` bounds completed Phase 1; `context/changes/m3l4-browser-exercise/plan.md` bounds the integrated UI coverage. Neither closes canonical Phase 2.

## Open Questions

No material domain decision remains for this bounded proposal. Technical execution gates remain unproven: disposable witness behavior/privileges, fixture DDL cleanup and valid mutant sensitivity. Stop implementation if they cannot be established; do not replace them with mocked transactions or prevalidation assertions. Phase 3 overlap/committed-response-loss work and Phase 4 CI enforcement remain excluded.
