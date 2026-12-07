# Copy contract from selected date implementation plan

## Overview

Deliver S-09 / FR-010: an employee opens a saved contract, prepares an editable copy from a chosen start date, and saves a separate contract with independent automatic invoices. The source and its history remain unchanged.

## Current State Analysis

Base e5ce827 is clean and includes archived S-07/S-08. Contract creation already validates calendar dates, date order, exact amounts and supported cycles; submission UUID uniqueness plus initial-term comparison protects retries even after later amendments. Database insert triggers create initial history and due first invoices. All authenticated users share CRM access. There is no copy entry point. The ordinary ContractForm restores one per-user tab draft, which must not overwrite copy seeds. Main roadmap has S-09 ready; worker roadmap is absent and will not be created.

## Desired End State

An authenticated employee or administrator follows Copy contract from source detail. Current customer, policy, subject, amount, cycle and end date are prefilled; start date is blank and required so the employee explicitly chooses it. All business fields remain editable. Existing validation rejects an end before the chosen start; no duration shift, date restriction or historical reconstruction is invented. Save creates a fresh contract/submission identity, revision zero, independent history and established schedule. Cancel/Back and GET requests perform no database writes. Identical retries return one saved copy; changed retries conflict.

### Key Discoveries:

- `src/lib/contracts/repository.ts:29`: createContract inserts with authenticated attribution and recovers identical submissions using initial terms.
- `src/lib/contracts/http.ts:96`: submitContract enforces identity and same Origin, keeps invalid values and safely handles failures.
- `src/components/contracts/ContractForm.tsx:65`: ordinary draft recovery currently overrides supplied seed values.
- `src/lib/contracts/draft.ts:6`: storage uses one user key; signout already clears the entire contract-draft prefix.
- `supabase/migrations/20261111000400_contract_amendments.sql:14`: inserts record independent initial historical terms.
- `src/pages/contracts/[id].astro`: source detail already loads authenticated saved records and invoice history.

## What We're NOT Doing

No schema migration, persistent copy lineage, automatic renewal, inferred duration/end-date shift, new duplicate-policy rules, historical-version reconstruction, copying invoice rows, changing source terms, role changes, publication, archive, milestone closure or main-roadmap modification.

## Implementation Approach

Add a read-only copy page and source-specific POST that verifies authenticated same-origin access and source existence before delegating the existing create flow. Seed only editable business fields, a new submission UUID and fixed currency. Explicitly reject source submission identity and unexpected immutable/context fields. Share existing validation and insertion rather than adding a second creation implementation. Scope copy drafts by source UUID, retaining ordinary new-contract draft behavior and clearing only the matching saved submission across scopes.

## Phase 1: Copy preparation and guarded save

### Overview

Implement pure copy preparation and an HTTP boundary with reusable create behavior.

### Changes Required:

**Files:** `src/lib/contracts/copy.ts` (new), `tests/contracts/copy.test.ts` (new), `package.json`.

**Intent:** Copy current editable fields exactly without metadata or old identity. Preserve existing save/retry contracts while checking source context.

**Contract:** Seed start date blank, retain editable end date, issue fresh submission UUID. POST helper accepts authenticated identity, source loader and existing create callback; rejects anonymous/foreign Origin, invalid/missing source, immutable injection and original submission reuse. Safe 404/422/503 states retain appropriate user entries; identical retries use existing save semantics.

### Success Criteria:

#### Automated Verification:

- Copy preparation and HTTP tests pass, including identity isolation, date validation, authorization and safe failures.
- A deliberate identity-boundary break makes a focused test fail, and restored source passes type/lint checks.

## Phase 2: Copy view and isolated draft integration

### Overview

Expose copy preparation through the established contract form without draft contamination.

### Changes Required:

**Files:** `src/pages/contracts/[id]/copy.astro`, `src/pages/api/contracts/[id]/copy.ts` (new), `src/pages/contracts/[id].astro`, `src/components/contracts/ContractForm.tsx`, `src/lib/contracts/draft.ts`, `src/env.d.ts`, `tests/contracts/draft.test.ts`.

**Intent:** Add clear Copy contract entry, editable prefilled form, explicit chosen start, save-copy action and source Cancel navigation. Keep ordinary create/edit flows intact.

**Contract:** Copy page uses authenticated GET and safe unavailable/not-found states. Copy POST rewrites validation errors to the same copy route. Copy draft storage is isolated per user/source; refresh retains fields and retry UUID, ordinary drafts cannot override copies, success clears the matching submission and Cancel clears only its copy draft. Use existing form controls and responsive wrapping. A new view is feature work; 10x-ui restyle generation is not applicable, but visual/focus/overflow checks apply.

### Success Criteria:

#### Automated Verification:

- Draft tests pass for ordinary/copy/source/user isolation, restore, cancel and successful-save clearing.
- Build, Astro check, lint and dashboard contract check pass with no new errors.

## Phase 3: Persistence, browser and full review

### Overview

Verify independent identity/schedules and original immutability on labelled disposable resources, then exercise both viewport sizes.

### Changes Required:

**Files:** `scripts/smoke-contract-copy.mjs` (new), `package.json`, `tests/contracts/persistence.test.mjs`, `context/changes/copy-contract-from-selected-date/reviews/impl-review.md` (new).

**Intent:** Verify real persistence and rendered application rather than only mocked callbacks. Map every requirement to actual evidence.

**Contract:** Smoke refuses non-loopback, wrong port or non-session-owned resources. Verify source with amendments and invoices is unchanged, current fields seed exactly, Back/Cancel create nothing, edited copy has independent identity/history/schedule, past/future/equal-bound/calendar errors and all cycles follow existing invoice rules, retries/concurrent submits save one copy and changed retry conflicts. Existing contract/invoice/admin regressions remain green. Keep human preview open. Full phases 1–3 serial review is disclosed if independent review is unavailable without publishing.

### Success Criteria:

#### Automated Verification:

- Isolated persistence/copy smoke passes including exact snapshots, original history immutability, scheduling and retries/concurrency.
- Existing contract, invoice and administrator regression gates pass on isolated resources.

#### Manual Verification:

- Desktop actual browser flow verifies copy seed/edit/save, date errors, Cancel/Back, independent details and original records.
- Genuine 390x844 actual browser verifies the same flow, keyboard focus, draft isolation/refresh, long identifiers and overflow.
- Full phases 1–3 implementation review is APPROVED with no unresolved actionable findings and concrete evidence mapping.

## Testing Strategy

Run focused unit tests first, then build/type/lint, real database and built-runtime smoke with disposable binding guards, existing regression gates, and actual session Browser checks. Deliberately break protected identity logic after staging, confirm a focused test turns red and restore exact staged source. Do not reset retained stacks. Screenshots, logs and private fixture credentials stay in temporary storage; durable non-shipping deliverables, if needed, belong in session artifacts.

## Performance Considerations

One source read per copy page/save plus the existing insert/retry queries. No new polling or account/data scans in production.

## Migration Notes

No migration. Copies use established contract insert, invoice dispatcher and history triggers. Existing rows are not updated. Rollback removes the copy entry point without deleting already-created independent contracts.

## References

- Authoritative `D:/Project/10Devs/context/foundation/roadmap.md`, S-09; PRD FR-010 and Business Logic, excluding credential-bearing sections.
- Existing contract repository, HTTP validation, form, draft storage and insert/history migrations.

## Progress

### Phase 1: Copy preparation and guarded save

#### Automated

- [x] 1.1 Copy preparation and HTTP tests pass, including identity isolation, date validation, authorization and safe failures. — 4582775
- [x] 1.2 A deliberate identity-boundary break makes a focused test fail, and restored source passes type/lint checks. — 4582775

### Phase 2: Copy view and isolated draft integration

#### Automated

- [x] 2.1 Draft tests pass for ordinary/copy/source/user isolation, restore, cancel and successful-save clearing. — c28f223
- [x] 2.2 Build, Astro check, lint and dashboard contract check pass with no new errors. — c28f223

### Phase 3: Persistence, browser and full review

#### Automated

- [x] 3.1 Isolated persistence/copy smoke passes including exact snapshots, original history immutability, scheduling and retries/concurrency. — 4f63bb3
- [x] 3.2 Existing contract, invoice and administrator regression gates pass on isolated resources. — 4f63bb3

#### Manual

- [x] 3.3 Desktop actual browser flow verifies copy seed/edit/save, date errors, Cancel/Back, independent details and original records. — 4f63bb3
- [x] 3.4 Genuine 390x844 actual browser verifies the same flow, keyboard focus, draft isolation/refresh, long identifiers and overflow. — 4f63bb3
- [x] 3.5 Full phases 1–3 implementation review is APPROVED with no unresolved actionable findings and concrete evidence mapping. — 4f63bb3
