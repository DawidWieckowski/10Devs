---
date: 2026-12-23
researcher: 10devs-4
git_commit: 69ab29b432a63b879a26a7a0740ec6c151507c2b
branch: orchestrator/m3l4-e2e/invoice-deletion
repository: 10Devs
topic: Invoice deletion eligibility and billing/history policy
tags: [invoices, deletion, research]
status: complete
last_updated: 2026-12-23
last_updated_by: 10devs-4
---

# Research: invoice deletion

## Question and current boundary

The human requests actual invoice deletion for Builder CRUD, not contract retirement or a renamed cancellation. This scoped research began sequentially around the financial-policy dependency. The human subsequently confirmed the recommended policy on 2026-12-23. No code, migration, test or runtime request has been executed; the native complexity/outline checkpoint remains ahead of implementation planning.

The new worktree is `C:/Users/Bucoglowaty/AppData/Local/Temp/10devs-4-invoice-deletion`, branch `orchestrator/m3l4-e2e/invoice-deletion`, based on actual local main `69ab29b`. No paused draft, runtime bindings or dependency installation was copied. The Builder gap plan and both Phase 3 workspaces remain separate and untouched.

## Existing authoritative behavior

- PRD FR-004 requires separate missing billing periods to be generated after downtime, regardless of earlier approval (`context/foundation/prd.md:69–75`). FR-005/006 permit editing/regeneration of unapproved invoices; FR-007 approves them; FR-008 explicitly preserves cancelled approved snapshots and their replacement links (:75–83). These requirements do not define invoice deletion.
- Invoice RLS grants authenticated shared read, not direct deletion (`supabase/migrations/20261111000100_first_contract_invoice.sql:21–24`). Contract creation can immediately insert a due first invoice (:27–47); an eligibility rule requiring a contract to have no invoices would not implement the requested operation on those invoices.
- The effective scheduler uses `contract_history.dispatch` (`20261111000400_contract_amendments.sql:115`). Its missing-period check looks for an existing invoice of that contract/date (:168–169); both public scheduler wrappers delegate to it (:190–199). Physically removing the invoice can therefore make that period eligible again. The later replacement migration changes conflict handling, not this existence rule (`20261206000100_invoice_replacement.sql:89–99`).
- Current indexes reserve one root and one active invoice per contract/period. A unique successor link and composite foreign key preserve the same contract/date (`20261206000100_invoice_replacement.sql:5–27`). Approved/cancelled rows retain approval metadata; cancellation records actor/time and returns the same saved successor on ordinary replay (:29–65). Hard-deleting a chain node conflicts with that history contract.
- Edit and regeneration RPCs lock and check unapproved status/reviewed revision (`20261129000100_invoice_corrections.sql:26–29`, `:74–83`). Approval and replacement have corresponding state/revision guards. A deletion marker would need consistent handling at these mutation boundaries, not merely a hidden link in the page.
- Read paths include first invoice and recurring root pagination (`src/lib/invoices/repository.ts:16`, `:39`), direct detail (:85) and successor lookup (:217). Deleted presentation must not silently shift the first-invoice meaning or break history navigation. The invoice detail page shows actions from saved state (`src/pages/invoices/[id].astro:11–17`); edit form logic currently treats unapproved status as editable (`src/lib/invoices/http.ts:63–73`).
- Shared employee access is deliberate (`prd.md:118`). Existing HTTP mutation boundaries enforce identity, same origin and UUID before storage, with reviewed revisions and private responses. There is no existing per-record ownership rule to invent for deletion.

## Approved deletion policy

The human approved a genuine reversible logical-delete operation restricted to **unapproved invoices outside replacement chains**: no predecessor and no successor. Approved and cancelled invoices, and unapproved replacement successors, remain ineligible. Preserve their snapshots, approval/cancellation attribution and links unchanged.

Retain an audit row/period reservation for an eligible logically deleted invoice, hide it from ordinary active invoice actions, show an explicit deleted/read-only state through appropriate historical access, and provide deliberate restoration. A deleted invoice cannot be approved, edited, regenerated or replaced without the agreed restoration path. A repeated delete must not create another effect or rewrite its original deletion attribution. Authorization would follow existing shared employee/admin invoice editing, with explicit same-origin confirmation and reviewed-revision handling.

The approved scheduling choice is **no automatic recreation of the deleted period**, while future contract periods and catch-up for other missing periods continue unchanged. This is deletion of a selected invoice record from active use, not contract termination or financial cancellation. It comes from the explicit human decision, not an inference from the old PRD.

A physical-delete requirement is materially different. It needs an explicit answer about period recreation and durable audit/period reservation; simply deleting a row and letting the scheduler recreate it would make deletion transient. No physical purge is recommended before that decision. Reversible deletion also must not be presented as proof of course-reviewer acceptance: badge evaluation is separate.

## Reuse and focused downstream scope

Reuse main's persistence observers for exact contract/history/invoice state, original approval attribution, no-orphan/cardinality checks and existing access/revision tests (`tests/invoices/persistence.test.mjs:554–607`, `:1249–1437`). Main's existing built smoke and invoice UI conventions provide real request/confirmation/history patterns. None of the paused Phase 3 draft, private probes or stopped mutation work is needed or authorized for this change.

After policy confirmation, the plan must cover eligibility and restoration, scheduler non-resurrection versus future billing, deleted read-model/action guards, ordinary/repeated/stale confirmation, auth/private diagnostics, and unchanged approved/replacement history. Verification must use fresh owned disposable infrastructure and separately inspected deliberate-break/restoration and browser evidence. No such verification has run yet. The required native complexity/budget/outline checkpoint remains ahead of writing the implementation plan.

## Minimal design implications and next checkpoint

Do not ask the settled policy again. A retained-row `deleted` state is the minimal existing-pattern candidate: the current edit/regenerate/approve/replacement RPCs reject states other than their required unapproved/approved states, and existing scheduler existence checks and the active-period index continue reserving the row. The schema must explicitly validate deleted lifecycle state/attribution without changing approved/cancelled financial invariants. Delete/restore must lock and recheck the row and chain eligibility, preserve business fields and contract/history data, guard reviewed revisions, and avoid additional writes on repeated commands. Deletion/restore ordering versus approval must not rely solely on UI state.

Read-model design must preserve period identity: a deleted first invoice must not be reported as a missing invoice that should be regenerated, or silently replaced by the next period. Direct detail remains explicitly deleted/read-only with deliberate restore; ordinary approval/edit/regeneration/replacement actions stay unavailable. Existing shared authorization and private response/diagnostic conventions remain applicable.

Proposed plan structure is four phases: owned setup/database state machine and persistence proof; repository/API and deleted read-only semantics; confirmation/restore UI with supported browser verification; sensitivity/restoration/regressions/review/local commits/cleanup. HIGH complexity and zero substantive questions are proposed because policy is settled but the change crosses persistence, billing reservation, state guards and UI. Native confirmation of that complexity/budget/outline is pending. No implementation plan is written before that checkpoint and no Phase 3 stopped work is resumed.
