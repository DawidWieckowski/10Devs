# Correct or Regenerate an Unapproved Invoice Implementation Plan

## Overview

Deliver roadmap S-05, FR-005 and FR-006: employees correct an unapproved invoice or explicitly replace its snapshot with the current contract, losing manual corrections without creating another invoice for the period. The user approved the field boundary, exact regeneration preview, and three phases.

## Current State Analysis

Local main is 668cff5 and includes merged S-03 recurring catch-up and S-04 effective-dated contract amendments. Invoice snapshots are shared read-only records; they have no mutation revision or invoice-by-ID route. Existing amendment RPCs, HTTP rewrites and stale-form handling provide the model. Local prerequisite migrations through 20261111000400 were applied on 2026-11-29 after backup; exact comparison preserved six contracts and one invoice, and six baseline contract-history rows were initialized. Unrelated toolkit, AGENTS, prior review and untracked roadmap changes remain outside the phase staging set.

## Desired End State

Either employee opens an existing first or recurring invoice, edits customer/subject/policy/amount values, and reopens the same saved record. Payment cycle stays read-only during direct edits. Regeneration shows current contract values before confirmation and replaces all snapshot business fields only if both displayed revisions are still current. Invoice identity, contract link, period/due date, creation time, currency and row count remain unchanged; automatic generation never overwrites these records.

### Key Discoveries:

- Shared invoice SELECT-only access and unique contract/due date: supabase/migrations/20261111000100_first_contract_invoice.sql:2–25.
- Amendment auth, strict payload and revision/lock model: supabase/migrations/20261111000400_contract_amendments.sql:48–109.
- Automatic catch-up intentionally reads historical terms; regeneration must instead read the current contract: same migration:136–183; PRD FR-006.
- Invoice reads currently locate first or recurring records only: src/lib/invoices/repository.ts:13–63.
- Existing route protection omits invoices: src/lib/contracts/http.ts:63–74; both page and API root classification must change.
- Invoice identity is already rendered in first/recurring snapshots: src/components/invoices/FirstInvoice.astro:22–29; src/pages/contracts/[id].astro:88–113.

## What We're NOT Doing

- Approval/status expansion (S-06), cancellation/replacement history (S-07), payment tracking, PDFs or delivery.
- Changing invoice dates/periods/ownership, changing the linked contract through invoice edits, or editing payment cycle directly.
- Changing historical scheduler/amendment policy, bulk operations, audit-history UI, global invoice search/list, dashboard restyling, or theme changes.
- Hosted migrations, deployments, privileged runtime provisioning, production writes, or paid activation.

## Implementation Approach

Reuse exact-decimal validation, session-bound repositories and optimistic revision checks. PostgreSQL is the authority for allowed fields, status, serialized current-contract regeneration and preserved invoice identity. Add a stable invoice view and separate edit/preview/confirmation flow; extend established auth, same-origin and no-store boundaries. Keep existing Node tooling and actual-built local smoke. Planner choices follow current amendment behavior: unchanged successful saves are no-ops, stale forms require reload, and retained input applies to validation/storage failures rather than silently rebasing browser drafts.

## Critical Implementation Details

Regeneration is an intentional exception to effective-dated automatic billing: copy current contract fields even for a historical invoice, but retain the invoice's original due date. Use the existing advisory/contract/invoice lock order to avoid deadlocks and compare both preview revisions after locks. Keep the direct-edit allowlist independent of regeneration's wider snapshot field set.

## Phase 1: Safe invoice mutations

### Overview

Add controlled invoice correction and regeneration without changing the invoice identity, billing period, contract, or other invoices.

### Changes Required:

#### 1. Invoice mutation migration

**File**: supabase/migrations/20261129000100_invoice_corrections.sql

**Intent**: Permit authenticated employees to correct an unapproved snapshot through narrow transactional operations while keeping direct table writes closed.

**Contract**: Add public.invoices.revision integer not null default 0, initially preserving every existing snapshot. Expose authenticated-only edit_unapproved_invoice(invoice_id uuid, expected_revision integer, fields jsonb) and regenerate_unapproved_invoice(invoice_id uuid, expected_revision integer, expected_contract_revision integer), with stable saved/stale/missing/invalid/not_editable outcomes. Require auth.uid(), fixed empty search_path, qualified objects, revoked public/anon execution, and explicit authenticated grants. Check status = unapproved inside the locked transaction without introducing approval states. Both operations share the same revision. An unchanged successful operation is a no-op without increment; a changed snapshot increments once. Invalid or stale requests make no changes. Retain RLS and deny direct authenticated INSERT/UPDATE/DELETE.

**Contract**: Manual-edit fields are exactly customer_name, customer_address, customer_email, customer_phone, customer_tax_id, insurance_category, insured_subject, policy_number, and amount. Required text/optional nulls/limits and email validity match contract conventions. Require canonical positive two-decimal amount strings no greater than 9999999999.99; retain unscaled numeric constraints without rounding. Reject unknown or forged identity/date/currency/status/cycle/revision fields and wrong JSON types. Never mutate id, contract_id, due_date, created_at, currency, or payment_cycle through manual edits.

**Contract**: Regeneration copies all invoice-owned business snapshot fields, including payment_cycle and optional nulls, from the current insurance_contracts row; currency remains PLN. It ignores historical terms and schedule eligibility because FR-006 explicitly replaces an existing invoice from the current contract. Preserve invoice identity, due date, creation time and row count; never delete/reinsert or call the insert-only dispatcher. Serialize regeneration with contract amendments using their established advisory-lock -> contract-row -> invoice-row order, then compare both expected revisions before copying. Editing locks the invoice and compares its revision before mutation. Regeneration fails stale when either record changed after preview, even if the values happen to match. No contract/history/other-invoice changes.

#### 2. Validation, repository, and types

**Files**: src/lib/invoices/validation.ts; src/lib/invoices/repository.ts; src/types/database.ts

**Intent**: Keep exact-money and error handling consistent with existing repositories while supplying invoice-ID reads and mutation operations.

**Contract**: Add invoice-specific validation reusing normalizeAmount and text rules without requiring contract dates. Define typed editable fields and discriminated mutation outcomes. Add getInvoice by UUID and wrappers for the two RPCs; select revision with existing invoice reads and retain amount::text. Extend database table and RPC types. Existing first/recurring invoice reads remain compatible.

#### 3. Persistence and validation regressions

**Files**: tests/invoices/persistence.test.mjs; tests/invoices/validation.test.ts; package.json

**Intent**: Verify database boundaries and independent validation before connecting forms.

**Contract**: Test every editable field and optional clearing, smallest/largest exact amounts, malformed/extra fields and precision, shared-employee access, anonymous RPC denial and direct-write denial. Prove edits preserve fixed fields, contract/history and other invoices. Regenerate from an amended current contract, including cycle/null changes, and prove original identity/date/count and no scheduler overwrite. Cover stale invoice and contract revisions, edit/edit, edit/regenerate and regenerate/regenerate races, contract-amendment serialization, and no-op behavior. Preserve existing scheduler and amendment tests. Test the noneditable guard with transaction-scoped test-only status expansion that rolls back; do not add production approval capability. Add new tests to the existing Node/TypeScript scripts.

### Success Criteria:

#### Automated Verification:

- Fresh migration applies to disposable local Supabase and preserves existing contract/invoice IDs and values apart from the new zero revision: `npx.cmd supabase db reset --local` plus the seeded migration-preservation probe.
- Invoice validation/persistence and contract regressions pass: `npm.cmd run test:invoices` and `npm.cmd run test:contracts`.
- Types and lint pass: `npx.cmd astro check` and `npm.cmd run lint`.

## Phase 2: Employee invoice flow

### Overview

Let employees open a specific invoice, save corrections, or inspect and confirm a replacement from the current contract.

### Changes Required:

#### 1. Protected invoice routes and HTTP contract

**Files**: src/pages/invoices/[id].astro; src/pages/invoices/[id]/edit.astro; src/pages/invoices/[id]/regenerate.astro; src/pages/api/invoices/[id].ts; src/pages/api/invoices/[id]/regenerate.ts; src/lib/invoices/http.ts; src/lib/contracts/http.ts; src/env.d.ts

**Intent**: Provide a stable invoice-by-ID flow reachable from the first invoice and any recurring page, independent of pagination.

**Contract**: Extend exact CRM-root protection to /invoices and /api/invoices and classify both API roots as anonymous JSON HTTP 401. Require same-origin POSTs and employee-session Supabase clients; never service-role credentials in request handlers. All invoice pages, API successes and errors are private, no-store. Return 303 to the same invoice detail after a successful mutation, 404 for missing/invalid IDs, 409 for stale or noneditable records, 400/422 for malformed/invalid forms, and safe 503 for storage failure. Reject duplicate revision/action fields. Use the established API-to-page rewrite and typed locals to retain input without putting customer data into URLs. On conflict retain input but require reload before another save.

#### 2. Invoice forms and exact regeneration preview

**Files**: src/components/invoices/InvoiceForm.tsx; src/lib/invoices/presentation.ts; invoice routes above

**Intent**: Make the chosen field boundary and destructive replacement clear while keeping new invoice UI on existing semantic tokens and controls.

**Contract**: Edit preloads the saved invoice, exposes only the nine approved fields, and displays payment cycle, PLN, due date and contract link as read-only context. Reuse shared Button variants and semantic spacing/type/color tokens. Retain entries on validation/storage errors, show accessible field errors and pending submission state, and provide cancel/back navigation. Follow existing amendment freshness handling for bfcache/reload; do not reuse contract-creation draft keys or silently restore stale invoice revisions. No autosave or new global invoice list.

**Contract**: Regeneration GET loads current invoice and current contract snapshot, renders the exact proposed replacement (including cycle), invoice due date and explicit loss-of-manual-corrections warning. Confirmation submits only the invoice revision, contract revision and deliberate confirm action; the server copies authoritative current fields, not hidden browser snapshot values. If invoice or contract changes after preview, render a 409 with no mutation and require a new GET preview before confirmation. Cancel is read-only. A load failure or missing contract must not display a confirmable success state.

#### 3. Navigation and HTTP regressions

**Files**: src/components/invoices/FirstInvoice.astro; src/pages/contracts/[id].astro; tests/invoices/http.test.ts; tests/invoices/presentation.test.ts; tests/contracts/http.test.ts; package.json

**Intent**: Expose the new flow without restyling existing views or breaking shared invoice history.

**Contract**: Add invoice-ID links in first and recurring invoice presentations; preserve existing pagination. New invoice pages are functional new views through the normal change chain; no dashboard or shared-theme restyle. Test exact root matching versus prefix collisions, unauthorized/cross-origin requests before persistence, malformed/duplicate revisions, field retention, 303/404/409/422/503, snapshot display, exact replacement preview, and refusal of stale previews.

### Success Criteria:

#### Automated Verification:

- Build, types and lint pass: `npm.cmd run build`, `npx.cmd astro check`, and `npm.cmd run lint`.
- Invoice HTTP/presentation/validation/persistence and contract tests pass: `npm.cmd run test:invoices` and `npm.cmd run test:contracts`.
- Ordinary local access and existing contract/invoice smoke pass: `npm.cmd run smoke` and `npm.cmd run smoke:contracts`.

#### Manual Verification:

- As each local employee, open first and recurring invoices, edit approved fields, verify fixed billing context, exact amounts after refresh, keyboard navigation, validation feedback and stale-edit reload recovery.
- Preview regeneration from an amended current contract, confirm the exact replacement and loss warning, cancel without writes, and verify that an invoice or contract change requires a fresh preview.

**Implementation Note**: Pause for human confirmation before marking manual criteria complete or committing the phase.

## Phase 3: End-to-end verification

### Overview

Prove the full shared correction/regeneration workflow and record safe local migration and rollback instructions.

### Changes Required:

#### 1. Built application correction smoke and CI

**Files**: scripts/smoke-invoice-corrections.mjs; tests/invoices/local-targets.test.mjs; .github/workflows/ci.yml; package.json

**Intent**: Exercise the real built request flow with two employees and preserve fail-closed local test binding.

**Contract**: Add smoke:invoice-corrections and wire it into the existing disposable CI job. Require loopback URL/key/project checks and verified local employee sessions accepted by the built app before fixture mutations. Prefer the established actual-built Wrangler harness with in-memory test bindings; keep privileged keys confined to fixture setup/cleanup. Cover both employees, first and recurring invoice links, edit persistence, exact preview, confirm/cancel, current-contract regeneration, same ID/period/count, stale invoice and contract previews, cross-origin/anonymous denial and private no-store. Replay submission must not duplicate invoices or overwrite a newer revision. Rerun the scheduled dispatcher after correction and regeneration and prove it leaves saved invoices unchanged while generating later periods normally. Clean tracked invoices before contracts and remove private history fixtures only through admin cleanup; reject hosted targets and preserve retained data.

#### 2. Verification and rollout guide

**File**: context/changes/correct-unapproved-invoice/verification-guide.md

**Intent**: Make release ordering and data retention reviewable without performing a deployment.

**Contract**: Document additive migration before app rollout, existing zero revisions, session-only RPC use, retained period/identity, exact preview/stale behavior and unchanged S-03/S-04 generation. Rollback returns the application only; retain corrected invoice data and revision fields and keep arbitrary UPDATE privileges revoked. Record actual gate results and their limits, manual test recipe and disposable-data preservation. No automatic archive or hosted publication.

### Success Criteria:

#### Automated Verification:

- All invoice and contract regression tests pass: `npm.cmd run test:invoices` and `npm.cmd run test:contracts`.
- Built local correction, scheduler and access smoke pass: `npm.cmd run smoke:invoice-corrections`, `npm.cmd run smoke:invoices`, `npm.cmd run smoke`, and `npm.cmd run smoke:contracts`.
- Final build, types and lint pass: `npm.cmd run build`, `npx.cmd astro check`, and `npm.cmd run lint`.

#### Manual Verification:

- Confirm the two-employee built edit/preview/confirm workflow and conflict recovery; verify one invoice identity/period survives corrections, regeneration and subsequent scheduling.
- Review the rollout guide for migration order, local-only evidence, unchanged historical invoices outside the selected record, and data-preserving rollback.

**Implementation Note**: Pause for human confirmation before marking manual criteria complete or committing the phase.

## Testing Strategy

### Unit Tests:

Validate exact money and the nine-field boundary, optional nulls and text/email limits. Test page/API authentication, origin checks, malformed/duplicate versions, result mappings, private responses, retained values and regeneration preview freshness with the existing Node runner.

### Integration Tests:

Use actual disposable Supabase and built Worker requests. Add failing regressions before behavior changes. Test migration on seeded preexisting records, permissions, concurrent edits/regeneration/amendments, noneditable guard, exact current-contract snapshots, preserved identity and no scheduler rewrite. Each phase includes the implementation skill's staged deliberate-break check and unconditional restoration.

### Manual Testing Steps:

1. Open first and recurring invoice links as both employees.
2. Edit allowed fields and check errors, refresh and stale recovery.
3. Amend the contract, preview replacement, cancel, then confirm and verify exact values on the same invoice.
4. Change invoice or contract after preview; verify rejection without mutation and a fresh-preview recovery.
5. Verify the scheduling regression and review migration/rollback guidance.

## Performance Considerations

Invoice mutations load one invoice and at most its linked contract. Keep reads by primary key, mutation work bounded, no page-dependent generation and no whole-history scans or unbounded lists. Regeneration shares the existing billing lock only for its short transaction; do not run RPC calls while a human is viewing the preview.

## Migration Notes

Add a migration after the existing four contract/invoice migrations; preserve deployed migration files. Validate both a fresh database and a seeded pre-migration fixture. Use a separate disposable stack or privately back up auth, public AND contract_history data before any local reset, then restore and compare retained records after verification. Existing data contains effective-date history; backing up public/auth alone is insufficient. Keys and account passwords stay in ignored files or process memory, never chat/artifacts. Apply no hosted migrations. Application rollback retains snapshots and revision counters; never restore old invoice contents or drop invoice rows as rollback.

## References

- context/foundation/roadmap.md — S-05, with S-06/S-07 excluded.
- context/foundation/prd.md — US-01, FR-001, FR-005, FR-006, Business Logic and shared access.
- context/changes/amend-contract-future-invoices/plan.md — revision checks, current-contract history and local verification.
- src/lib/contracts/http.ts; src/pages/api/contracts/[id].ts; src/pages/contracts/[id]/edit.astro — request/rewrite conventions.
- User decisions 1A and 2A, and approval of the three phases on 2026-11-29.

## Progress

### Phase 1: Safe invoice mutations

#### Automated

- [x] 1.1 Fresh migration applies to disposable local Supabase and preserves existing contract/invoice IDs and values apart from the new zero revision: `npx.cmd supabase db reset --local` plus the seeded migration-preservation probe. — a4355d3
- [x] 1.2 Invoice validation/persistence and contract regressions pass: `npm.cmd run test:invoices` and `npm.cmd run test:contracts`. — a4355d3
- [x] 1.3 Types and lint pass: `npx.cmd astro check` and `npm.cmd run lint`. — a4355d3

### Phase 2: Employee invoice flow

#### Automated

- [x] 2.1 Build, types and lint pass: `npm.cmd run build`, `npx.cmd astro check`, and `npm.cmd run lint`. — b40680c
- [x] 2.2 Invoice HTTP/presentation/validation/persistence and contract tests pass: `npm.cmd run test:invoices` and `npm.cmd run test:contracts`. — b40680c
- [x] 2.3 Ordinary local access and existing contract/invoice smoke pass: `npm.cmd run smoke` and `npm.cmd run smoke:contracts`. — b40680c

#### Manual

- [x] 2.4 As each local employee, open first and recurring invoices, edit approved fields, verify fixed billing context, exact amounts after refresh, keyboard navigation, validation feedback and stale-edit reload recovery. — b40680c
- [x] 2.5 Preview regeneration from an amended current contract, confirm the exact replacement and loss warning, cancel without writes, and verify that an invoice or contract change requires a fresh preview. — b40680c

### Phase 3: End-to-end verification

#### Automated

- [x] 3.1 All invoice and contract regression tests pass: `npm.cmd run test:invoices` and `npm.cmd run test:contracts`. — bb4b9ba
- [x] 3.2 Built local correction, scheduler and access smoke pass: `npm.cmd run smoke:invoice-corrections`, `npm.cmd run smoke:invoices`, `npm.cmd run smoke`, and `npm.cmd run smoke:contracts`. — bb4b9ba
- [x] 3.3 Final build, types and lint pass: `npm.cmd run build`, `npx.cmd astro check`, and `npm.cmd run lint`. — bb4b9ba

#### Manual

- [x] 3.4 Confirm the two-employee built edit/preview/confirm workflow and conflict recovery; verify one invoice identity/period survives corrections, regeneration and subsequent scheduling. — bb4b9ba
- [x] 3.5 Review the rollout guide for migration order, local-only evidence, unchanged historical invoices outside the selected record, and data-preserving rollback. — bb4b9ba
