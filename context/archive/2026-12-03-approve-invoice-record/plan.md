# Approve an Invoice Record Implementation Plan

## Overview

Implement roadmap S-06 and FR-007: an employee reviews an existing invoice and explicitly approves its saved snapshot. Approval records the employee and server time, prevents unapproved correction/regeneration, and never blocks future automatic invoices.

## Current State Analysis

S-05 is implemented, reviewed and archived; HEAD at discovery was 8413d3e. Invoices have shared authenticated reads, exact PLN amounts, a revision counter and narrow edit/regeneration RPCs, but status currently permits only unapproved. Invoice detail already exposes saved fields and actions. Presentation hardcodes Unapproved. Existing tests deliberately reject approved inserts and temporarily widen the status constraint; those assumptions must change. Unrelated toolkit, AGENTS, prior review and untracked roadmap edits remain outside staging.

## Desired End State

Either employee opens a first or recurring invoice, follows Review approval, sees the exact persisted snapshot, and confirms or cancels. Confirmation approves only the reviewed revision; a correction/regeneration after review causes a conflict requiring a fresh review. Approved records show approval time and the authenticated employee UUID reference, expose no correction/regeneration actions, and reject old forms at the database boundary. Repeated approval returns the existing approved result without changing revision, snapshot or attribution. A contract amendment alone does not invalidate review of an independent saved invoice.

### Key Discoveries:

- Status restriction and shared read-only table grants: supabase/migrations/20261111000100_first_contract_invoice.sql:18–25.
- Edit and regeneration already check status under invoice locks: supabase/migrations/20261129000100_invoice_corrections.sql:26–29, 73–83.
- Existing repository RPC convention: src/lib/invoices/repository.ts:96–139; strict form/auth/revision handling: src/lib/invoices/http.ts:31–58.
- Status is hardcoded in src/lib/invoices/presentation.ts:33; all first/recurring/detail presentations use this helper.
- Existing confirmation lifecycle: src/pages/invoices/[id]/regenerate.astro:63–113.
- Actual built local binding proof and tracked cleanup: scripts/smoke-invoice-corrections.mjs:130–196, 309–325.

## What We're NOT Doing

- Unapproval, cancellation, replacement/history operations (S-07), bulk approval, extra roles, account administration or approval delegation.
- Changing saved invoice business fields, invoice identity, contract, due date, period uniqueness or scheduler/amendment policy through approval.
- PDFs, delivery, payments, dashboard restyling, global invoice lists, hosted migrations, deployment or production writes.
- Looking up private auth emails or introducing a user directory: approval displays the stored employee UUID reference.

## Implementation Approach

Reuse session-bound PostgreSQL RPCs and the shared invoice revision. A separate confirmation page follows regeneration's explicit action, cancel and freshness handling. One status presentation mapping updates every invoice display. Add actual approval integration and built smoke, preserving all S-05 safety guards and the existing disposable local CI flow.

## Critical Implementation Details

Approval locks only the invoice and never acquires a contract/advisory lock afterward, avoiding reversed lock order with regeneration. Validate authentication and input first; an already-approved record returns a distinct successful existing-result outcome without mutation. For an unapproved record compare the reviewed revision under lock, then atomically set status, server timestamp, authenticated actor and increment revision once. Stale unapproved requests never approve unseen changes.

## Phase 1: Persist approval safely

### Overview

Add atomic, attributable approval while preserving existing snapshots and mutation guards.

### Changes Required:

#### 1. Approval migration

**File**: supabase/migrations/20261203000100_invoice_approval.sql

**Intent**: Allow only authenticated employees to approve a reviewed snapshot and keep attribution immutable through normal application operations.

**Contract**: Extend status to unapproved/approved; add nullable approved_at timestamptz and approved_by UUID referencing auth.users. Enforce paired metadata: unapproved has neither value, approved has both. Existing rows retain exact values and revision with null metadata. Expose approve_invoice(invoice_id uuid, expected_revision integer) returning approved/already_approved/stale/missing/invalid. Require auth.uid(), fixed empty search_path, qualified objects, authenticated-only execute and invoice row lock. For unapproved require valid matching revision; set status and authoritative metadata and increment once. Already approved returns already_approved without changes, regardless of valid submitted revision. Preserve RLS and denial of direct employee INSERT/UPDATE/DELETE; no unapprove operation. Existing S-05 status guards remain authoritative.

#### 2. Repository and types

**Files**: src/lib/invoices/repository.ts; src/types/database.ts

**Intent**: Expose typed approval and its persisted metadata through existing session-only reads.

**Contract**: Extend row/function types and all invoice projections with approved_at/by, preserving amount::text. Add approveInvoice wrapper with UUID/revision validation and distinct approved/already_approved outcomes; map failures safely without privileged credentials.

#### 3. Database regressions

**Files**: tests/invoices/persistence.test.mjs; tests/invoices/http.test.ts; tests/invoices/presentation.test.ts; package.json if required

**Intent**: Replace obsolete unapproved-only assumptions and prove the transition independently of HTTP.

**Contract**: Use unsupported status for invalid-status tests; replace test-only approved expansion with real RPC guard coverage. Cover actor/time consistency, shared visibility, exact preservation of identity/snapshot/contract/history/other invoices, malformed/null/negative/stale revisions, missing/anonymous requests, direct-write denial, repeated and competing approvals, edit/approval and regeneration/approval races. Approval wins block old mutations; prior correction wins make approval stale. Preserve all prior regressions and type fixture compatibility. A later period still generates independent of approval status.

### Success Criteria:

#### Automated Verification:

- Fresh local migrations and seeded preservation pass: `npx.cmd supabase db reset --local` plus an isolated seeded migration-preservation probe.
- Invoice and contract regressions pass: `npm.cmd run test:invoices` and `npm.cmd run test:contracts`.
- Types and lint pass: `npx.cmd astro check` and `npm.cmd run lint`.

## Phase 2: Add employee approval flow

### Overview

Let employees explicitly review and approve an invoice with accurate status and attribution everywhere it appears.

### Changes Required:

#### 1. Approval HTTP and routes

**Files**: src/lib/invoices/http.ts; src/pages/api/invoices/[id]/approve.ts; src/pages/invoices/[id]/approve.astro; src/env.d.ts

**Intent**: Reuse session-only confirmation and safe error handling for approval.

**Contract**: Add GET review of saved invoice only and POST endpoint accepting exactly expected_revision and action=confirm. Require session, same origin, valid UUID, strict single values and private/no-store for all responses. Return canonical 303 for newly or already approved, 404 missing, 400 malformed body, 422 invalid fields, 409 stale review and safe 503 unavailable. Error rewrites retain no customer data in URLs and offer fresh review/reload. Already approved GET shows existing attribution and read-only state without a new approval form. Never fetch current contract data as replacement content.

#### 2. Approval confirmation and displays

**Files**: src/pages/invoices/[id].astro; src/pages/invoices/[id]/approve.astro; src/lib/invoices/presentation.ts; src/components/invoices/FirstInvoice.astro; src/pages/contracts/[id].astro as needed

**Intent**: Make approval deliberate and distinguish persisted approved records from unapproved records.

**Contract**: Add Review approval from unapproved detail, a separate exact saved-snapshot page with an explicit read-only-after-approval warning, Confirm and Cancel. Follow existing pending-submit and bfcache freshness handling, shared Button variants and semantic tokens; no restyle. Show actual status everywhere, and server approval time plus employee UUID reference on invoice details. Approved records expose no correction/regeneration/approval form; stale open forms still fail at RPC. No unapprove action. Display stable time with explicit timezone; preserve exact PLN values.

#### 3. Route and presentation regressions

**Files**: tests/invoices/http.test.ts; tests/invoices/presentation.test.ts; tests/contracts/http.test.ts if needed

**Intent**: Verify the approval boundary and accurate shared displays without duplicating implementation.

**Contract**: Cover auth/origin denial before storage, malformed/unknown/duplicate action and revisions, canonical redirects, stale/unavailable/missing behavior, already-approved no-op display, attribution, status mapping and denial of existing edit/regeneration states.

### Success Criteria:

#### Automated Verification:

- Build, types and lint pass: `npm.cmd run build`, `npx.cmd astro check`, and `npm.cmd run lint`.
- Invoice and contract tests pass: `npm.cmd run test:invoices` and `npm.cmd run test:contracts`.
- Existing authentication and contract smoke pass: `npm.cmd run smoke` and `npm.cmd run smoke:contracts`.

#### Manual Verification:

- As both employees, review and approve first and recurring invoices, cancel without writes, refresh and verify accurate approved status, approval time and employee reference across invoice and contract displays.
- Verify stale-review recovery, unchanged repeated approval, read-only approved details, and rejection of old edit/regeneration forms.

**Implementation Note**: Pause for human confirmation before marking manual criteria complete or committing the phase.

## Phase 3: Verify the complete workflow

### Overview

Prove approval together with correction, shared access and automatic scheduling; document safe rollout and rollback.

### Changes Required:

#### 1. Built approval smoke and CI

**Files**: scripts/smoke-invoice-approvals.mjs; tests/invoices/local-targets.test.mjs; package.json; .github/workflows/ci.yml

**Intent**: Exercise actual built approval and concurrency boundaries with two local employees.

**Contract**: Add smoke:invoice-approvals using the established local CLI URL/key/project checks, two verified local sessions accepted by the public-only built app before writes, explicit disposable acknowledgment and empty contracts baseline. Use a separate privileged scheduler harness only for actual scheduled events. Cover first and recurring approval, cancel, current persisted review, stale edit/regeneration conflict, competing/repeated approval preserving original attribution/revision, shared status, denied old edits/regeneration, anonymous/cross-origin/no-store, unchanged identity/period/count and subsequent generation of later unapproved periods. Track preallocated submission IDs for cleanup even after POST-response assertion failure. Delete tracked invoices before contracts, history via cascade. Add hosted/missing-ack refusal regressions and run in disposable CI with existing smokes.

#### 2. Verification and rollout guide

**File**: context/changes/approve-invoice-record/verification-guide.md

**Intent**: Record actual evidence and release ordering without deploying.

**Contract**: Document migration before app, null metadata for existing unapproved records, server-only authoritative attribution, stale/retry semantics and immutable approved snapshots, unchanged scheduler policy, app-only retained-data rollback and no S-07 capability. Include exact local backup/restore scope, manual recipe, gate results and unverified hosted/CI/performance limits.

### Success Criteria:

#### Automated Verification:

- All regression tests pass: `npm.cmd run test:invoices` and `npm.cmd run test:contracts`.
- Actual built approval, correction, scheduling and access smoke pass: `npm.cmd run smoke:invoice-approvals`, `npm.cmd run smoke:invoice-corrections`, `npm.cmd run smoke:invoices`, `npm.cmd run smoke`, and `npm.cmd run smoke:contracts`.
- Final build, types and lint pass: `npm.cmd run build`, `npx.cmd astro check`, and `npm.cmd run lint`.

#### Manual Verification:

- Confirm two-employee approval/conflict/retry evidence and that subsequent scheduling preserves approved snapshots and still generates later periods.
- Review migration-before-app rollout, retained-data rollback, local-only evidence and verification limitations in the guide.

**Implementation Note**: Pause for human confirmation before marking manual criteria complete or committing the phase.

## Testing Strategy

### Unit Tests:

Cover strict confirmation parsing, access/origin checks before persistence, stale and existing-result mappings, real status/metadata presentation, safe errors and read-only action states.

### Integration Tests:

Use disposable local Supabase and actual built Workers for approval concurrency, shared visibility, stale review, retry identity, immutable approved records, scheduling independence and migration preservation. Each test-changing phase includes the implementation skill's staged deliberate-break check and unconditional restoration.

### Manual Testing Steps:

1. Open a first and recurring invoice as each employee; review every saved field and cancel once.
2. Confirm approval and verify status, timestamp and employee reference after refresh and through contract displays.
3. Keep a review open while the other employee corrects/regenerates; verify conflict and fresh-review recovery.
4. Retry approval; verify unchanged snapshot, revision and original attribution. Old correction/regeneration forms must fail.
5. Review actual scheduled-event evidence and the rollout/rollback guide.

## Performance Considerations

Approval is one primary-key row lock and bounded update. It does not scan history, wait on human review inside a transaction, or invoke the dispatcher. Existing bounded invoice pagination remains unchanged.

## Migration Notes

Before local resets back up auth, public AND contract_history, including the latest user test records; restore and compare exact records after disposable verification. Compare runtime URL and keys with local Supabase status, and prove employee identity in the built app before any fixture mutation. Synthetic-time dispatch requires an explicitly acknowledged empty disposable database. Privileged keys belong only to fixture tooling and the separate scheduler harness. Apply the additive migration before a separately authorized app deployment. Application rollback retains status, approval metadata, revisions and data; never drop approved records or reset their state. No hosted action is authorized by this plan.

## References

- context/foundation/prd.md — FR-007, shared access and scheduler independence.
- context/foundation/roadmap.md — S-06, prerequisite S-05 and deferred S-07.
- context/archive/2026-11-29-correct-unapproved-invoice/plan.md and verification-guide.md — read-only prior patterns/evidence.
- User choices 1A, 2A, 3A and phase approval on 2026-12-03.

## Progress

### Phase 1: Persist approval safely

#### Automated

- [x] 1.1 Fresh local migrations and seeded preservation pass: `npx.cmd supabase db reset --local` plus an isolated seeded migration-preservation probe. — 374843d
- [x] 1.2 Invoice and contract regressions pass: `npm.cmd run test:invoices` and `npm.cmd run test:contracts`. — 374843d
- [x] 1.3 Types and lint pass: `npx.cmd astro check` and `npm.cmd run lint`. — 374843d

### Phase 2: Add employee approval flow

#### Automated

- [x] 2.1 Build, types and lint pass: `npm.cmd run build`, `npx.cmd astro check`, and `npm.cmd run lint`. — 91521dc
- [x] 2.2 Invoice and contract tests pass: `npm.cmd run test:invoices` and `npm.cmd run test:contracts`. — 91521dc
- [x] 2.3 Existing authentication and contract smoke pass: `npm.cmd run smoke` and `npm.cmd run smoke:contracts`. — 91521dc

#### Manual

- [x] 2.4 As both employees, review and approve first and recurring invoices, cancel without writes, refresh and verify accurate approved status, approval time and employee reference across invoice and contract displays. — 91521dc
- [x] 2.5 Verify stale-review recovery, unchanged repeated approval, read-only approved details, and rejection of old edit/regeneration forms. — 91521dc

### Phase 3: Verify the complete workflow

#### Automated

- [x] 3.1 All regression tests pass: `npm.cmd run test:invoices` and `npm.cmd run test:contracts`. — b00e19f
- [x] 3.2 Actual built approval, correction, scheduling and access smoke pass: `npm.cmd run smoke:invoice-approvals`, `npm.cmd run smoke:invoice-corrections`, `npm.cmd run smoke:invoices`, `npm.cmd run smoke`, and `npm.cmd run smoke:contracts`. — b00e19f
- [x] 3.3 Final build, types and lint pass: `npm.cmd run build`, `npx.cmd astro check`, and `npm.cmd run lint`. — b00e19f

#### Manual

- [x] 3.4 Confirm two-employee approval/conflict/retry evidence and that subsequent scheduling preserves approved snapshots and still generates later periods. — b00e19f
- [x] 3.5 Review migration-before-app rollout, retained-data rollback, local-only evidence and verification limitations in the guide. — b00e19f
