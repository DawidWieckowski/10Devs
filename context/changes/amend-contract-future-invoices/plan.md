# Amend a Contract for Future Invoices Implementation Plan

**Status:** Approved 2026-11-29.

## Overview

Deliver S-04 with an authenticated, prefilled contract edit form and preserve invoice history through S-03 catch-up.

## Current State Analysis

The contract repository supports shared reads and idempotent creation. The contract table grants authenticated SELECT and limited INSERT. Existing invoices have their own snapshots and a unique contract/due-date key. The recurring dispatcher uses current contract data for all due dates, while the insert trigger handles an immediately due first invoice. The detail page uses contract start date as the first-invoice boundary.

## Desired End State

Employees see updated contract details after saving; an invoice retains its persisted values. A missing due date is recovered using the schedule and terms in force on that billing date.

**Approved billing policy.** Take the Warsaw date at the serialized save. Preserve the old schedule and terms through that date, inclusive. Start amended terms on the following local day. For example, a save on 29 November preserves an ungenerated 29 November invoice and uses new terms for a scheduled 30 November invoice. A cycle change uses the same original start-date anchor with the new interval for candidate dates after the cutoff. This can move the next due date. End-date edits apply prospectively, with the selected end date inclusive. Permit start-date correction only when both dates are later than the cutoff and no invoice exists. A save that leaves the same terms is a no-op.

## What We're NOT Doing

Invoice correction, regeneration, approval and replacement belong to later slices. S-04 also excludes forecast UI, scheduled future amendments chosen by employees, deployment and production data work.

## Implementation Approach

Use an append-only effective-date history with a latest contract row for existing screens. Serialize amendments and recurring generation with the existing dispatcher lock. Keep the create submission token tied to the original request and use a separate revision counter for edit concurrency.

## Critical Implementation Details

Multiple saves on the same Warsaw day must preserve the terms in force on that day. The largest revision for a given effective date supplies later terms. Resolve the next effective boundary before enumerating periods, so an amended cycle or end date cannot erase an already-due period. Derive the save date from the database clock after acquiring the lock. Keep numeric amounts exact across database and HTTP boundaries.

## Phase 1: Preserve due periods through contract amendments

### Overview

Add the versioned write path and make recurring recovery use it. Keep normal contract creation and first-invoice behavior working.

### Changes Required

- **Database migration** — add a migration after `20261111000300_recurring_invoice_dispatch.sql`. Add a revision counter to `insurance_contracts` and a private typed revision table keyed by contract and revision, indexed by contract, effective date and revision. Backfill revision zero with a baseline effective from the earliest supported date. Seed revision zero for new contracts in the insert transaction. Store all mutable invoice and scheduling fields. Retain revision zero for creation replay. Define a finite-date guard for computing the next local day.
- **Amendment RPC** — expose `amend_contract(contract_id uuid, expected_revision integer, terms jsonb)` to authenticated employees. A restricted definer function checks `auth.uid()`, validates the explicit terms payload and existing table constraints, and keeps identifiers, ownership, currency and submission ID outside the editable set. Under the dispatcher advisory lock and contract row lock, reject missing and stale revisions distinctly. Lock start-date edits once either date is due or any invoice exists. Atomically write the current fields and next history revision. Return the new revision or a stable outcome for validation, stale revision or missing contract. Keep direct UPDATE and revision-table access closed to employees.
- **Dispatch** — replace the internals of `generate_due_invoices` without changing signature or permissions. Select the highest revision for each effective date, take the next effective date as the exclusive upper bound, and enumerate the original anchored cycle within each revision's window. Keep existing inclusive end dates, Warsaw cutoff, deterministic ordering, batch cap, service-only access and conflict-ignore rule. Keep the insert trigger as-is for newly created contracts. Inspect the obsolete first-only RPC for compatibility and make it use the same historical source while preserving its first-only behavior, signature and service-only grants.
- **Create replay and types** — update `src/types/database.ts` and `src/lib/contracts/repository.ts`. On submission conflict compare the submitted terms and creator to revision zero with a narrow authenticated replay lookup. Preserve 303 to the same contract on identical retries and conflict for different input or creator. Keep history snapshots out of the ordinary contract read.
- **Regression coverage** — extend `tests/invoices/persistence.test.mjs` and `tests/contracts/persistence.test.mjs`. Cover migration with existing contract and invoice data, a past-due backlog beyond one batch, same-day edits, schedule changes, month-end and all cycles, shortening and extending end dates, future start changes, concurrent dispatch and amendments, concurrent stale writes, role restrictions and original create retries after amendment. Derive local test dates relative to the database date.

### Success Criteria

#### Automated Verification

- Migration applies to disposable Supabase and preserves existing invoices and contract IDs.
- Contract persistence and create-replay regressions pass with `npm run test:contracts`.
- Historical catch-up, dispatch concurrency and immutable snapshot regressions pass with `npm run test:invoices`.
- Astro checks, lint and build pass with `npx astro check`, `npm run lint` and `npm run build`.

#### Manual Verification

- Inspect the disposable database after a same-day edit and catch-up and confirm old, due-today and future periods use the proposed terms.

## Phase 2: Let employees edit a saved contract

### Overview

Connect the authorized edit flow to the amendment RPC and make the effective-date rule visible when saving.

### Changes Required

- **Routes** — add `src/pages/contracts/[id]/edit.astro` and `src/pages/api/contracts/[id].ts` for GET and form POST respectively. Add Edit contract to `src/pages/contracts/[id].astro`. Use existing authenticated client, CRM path protection, same-origin checks and private responses. Return 303 to the same detail page on success, 401 for anonymous access, 404 for missing contracts, 409 for stale edits and 400/422 for malformed or invalid fields. Re-render safe submitted values on validation errors; on stale edits prompt the employee to reload before saving again.
- **Form and repository** — reuse typed validation in `src/lib/contracts/validation.ts`, HTTP conventions in `src/lib/contracts/http.ts` and shared fields in `src/components/contracts/ContractForm.tsx`. Include a hidden expected revision and separate edit state in `src/env.d.ts` if needed. Keep create-only client drafts and submission tokens out of edit mode. Show the cutoff and the start-date restriction near the editable schedule. Pass exact amount strings and map the RPC outcomes explicitly.
- **HTTP regression tests** — extend `tests/contracts/http.test.ts` for route protection, origin enforcement, invalid values, decimal fidelity, 303, 404, stale 409 and unavailable 503. Verify existing create drafts and redirect behavior.

### Success Criteria

#### Automated Verification

- Contract HTTP, validation, draft and persistence tests pass with `npm run test:contracts`.
- Invoice regressions pass with `npm run test:invoices`.
- Astro checks, lint and build pass with `npx astro check`, `npm run lint` and `npm run build`.

#### Manual Verification

- Edit a saved contract as another employee on disposable local Supabase and verify details, retained invoice history, validation feedback and conflict recovery in the browser.

## Testing Strategy

Use existing Node test and loopback-only Supabase harnesses. Use the existing browser flow with synthetic data for manual checks. On execution, add focused failing regressions before implementation, verify the tests reject a deliberate regression, restore code, and run all phase gates before requesting manual confirmation.

## Performance Considerations

Keep bounded inserts and date ordering. Bound each schedule by its effective window before enumerating eligible offsets and verify that a large backlog still progresses across repeated ticks.

## Migration Notes

Use an additive migration. Existing terms become revision zero and existing invoices retain their original IDs and contents. Existing contracts represent the only pre-S-04 terms available. Validate existing and fresh data paths with disposable local Supabase only.

## References

- [Frame](frame.md)
- `context/foundation/prd.md` — US-01, FR-001, FR-003, FR-004 and Business Logic
- `context/changes/recurring-invoice-catch-up/plan.md` at b5340d4
- Local roadmap S-04

## Progress

> Convention: unchecked means pending. Append the closing commit SHA when a step lands.

### Phase 1: Preserve due periods through contract amendments

#### Automated

- [x] 1.1 Migration applies to disposable Supabase and preserves existing invoices and contract IDs. — 274dfbc
- [x] 1.2 Contract persistence and create-replay regressions pass with `npm run test:contracts`. — 274dfbc
- [x] 1.3 Historical catch-up, dispatch concurrency and immutable snapshot regressions pass with `npm run test:invoices`. — 274dfbc
- [x] 1.4 Astro checks, lint and build pass with `npx astro check`, `npm run lint` and `npm run build`. — 274dfbc

#### Manual

- [x] 1.5 Inspect the disposable database after a same-day edit and catch-up and confirm old, due-today and future periods use the proposed terms. — 274dfbc

### Phase 2: Let employees edit a saved contract

#### Automated

- [x] 2.1 Contract HTTP, validation, draft and persistence tests pass with `npm run test:contracts`. — 0ad547b
- [x] 2.2 Invoice regressions pass with `npm run test:invoices`. — 0ad547b
- [x] 2.3 Astro checks, lint and build pass with `npx astro check`, `npm run lint` and `npm run build`. — 0ad547b

#### Manual

- [x] 2.4 Edit a saved contract as another employee on disposable local Supabase and verify details, retained invoice history, validation feedback and conflict recovery in the browser. — 0ad547b
