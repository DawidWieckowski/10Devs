# Save Insurance Contract Implementation Plan

## Overview

Deliver roadmap S-01: an authenticated employee creates, saves, lists, and reopens an insurance contract. Persist the inputs needed by subsequent invoice slices without generating invoices in this change. Implements FR-001 and FR-002.

## Current State Analysis

The Astro application has Supabase cookie authentication and a recorded Cloudflare deployment, but no repository CRM schema, migrations, business routes, or persistence tests. No change-specific frame or research artifact exists; planning used the PRD, roadmap, stack document, and direct source inspection.

Middleware protects only the dashboard and redirects anonymous users. Existing smoke tests assert that redirect, so the PRD-required 401 needs coordinated implementation and test changes. Local Supabase configuration permits signups although the dedicated hosted project was previously configured to disable them. Hosted schema was not inspected; migration preflight must establish compatibility before applying SQL.

## Desired End State

An employee opens Contracts, creates a contract, receives its canonical detail page, and can reopen it from the shared list after refresh or a new login. Another authenticated employee sees the same record. Anonymous CRM page and API requests return HTTP 401, and direct database access cannot bypass authentication.

Required inputs are customer name and postal address, insurance category and insured-subject description, amount per invoice in PLN, start/end dates, and monthly, semiannual, or annual payment cycle. Email, phone, tax ID, and policy number are optional. Every record has a generated CRM reference; display the policy number when present and the CRM reference otherwise. Both remain visible on detail.

Past, current, future, and already-ended contracts are accepted. Dates are calendar dates, not timestamps; end date must be on or after start date, including equality. Monthly 1,200.00 PLN means each future invoice has amount 1,200.00 PLN, with no premium allocation. This slice creates no invoice, including for historical contracts.

### Key Discoveries:

- Cookie-aware server client is reusable: src/lib/supabase.ts:5.
- Existing access check and redirect: src/middleware.ts:4 and :18; corresponding assertions: scripts/smoke.mjs:46, :58, :68.
- Existing server form boundary: src/pages/api/auth/signin.ts:4; React form pattern: src/components/auth/SignInForm.tsx:43.
- Dashboard is a starter view: src/pages/dashboard.astro:8; navigation: src/components/Topbar.astro:6.
- Disposable local Supabase and preview smoke already run in CI: .github/workflows/ci.yml:27. Fixture provisioning rejects hosted URLs: scripts/seed-local-smoke.mjs:7.
- Local migrations are enabled: supabase/config.toml:53; configured seed file is absent at :65.

## What We're NOT Doing

- Invoice generation, scheduling, catch-up, approval, cancellation, or replacement.
- Contract amendment, copying, deletion, or automatic renewal.
- Customer-management screens, customer deduplication, or shared mutable customer profiles.
- Category-management screens or insurance-specific field sets.
- Currency conversion, premium splitting, tax calculations, or PDF generation.
- Employee provisioning, administrator-role setup, or changing existing employee access to owner-only access.
- Business duplicate detection across independent submissions; equal policy numbers are allowed.
- Automatic production migration or deployment during planning or test execution.

## Implementation Approach

Reuse Astro server rendering, ordinary form submissions, and the session-bound Supabase client. Store customer details on each contract as its entered snapshot; this avoids a separate customer lifecycle and keeps future invoice inputs explicit. Use PostgreSQL constraints and RLS alongside server validation. No service-role key belongs in application requests.

Implementation choices made by the planner, rather than additional user decisions: category is required free text; address is one required multiline field; generated CRM reference uses the full UUID in an unambiguous displayed format; amount is positive numeric with explicit scale and range constraints, at most 9,999,999,999.99 PLN. Currency is fixed to PLN. The user approved numeric with explicit constraints instead of numeric(12,2), because fixed-scale numeric silently rounds before constraints can reject excessive precision. These choices keep the first flow small and can be revised before implementation.

A unique submission UUID belongs to one creation attempt. Retry the same attempt with the same UUID. Atomically return the original record for identical normalized input; return conflict for changed input under the same UUID. Never overwrite the saved record on retry. Distinct form attempts may save identical business details. Same-origin POST enforcement complements session authentication.

## Phase 1: Persist valid contracts

### Overview

Introduce only the persistence and validation required by the selected flow, including database access enforcement and atomic retry behavior.

### Changes Required:

#### 1. Contract schema and access

**Files**: supabase/migrations/<timestamp>_create_insurance_contracts.sql; supabase/config.toml; src/types/database.ts

**Intent**: Persist complete contract snapshots and make records shared among authenticated employees while denying anonymous reads and writes. Align local signup closure with the hosted baseline and fix the nonexistent seed-file configuration without inventing business seed data.

**Contract**: public.insurance_contracts contains id UUID primary key, submission_id UUID unique, created_by UUID referencing auth.users, created_at timestamptz, policy_number nullable text, customer_name text, customer_address text, customer_email/customer_phone/customer_tax_id nullable text, insurance_category text, insured_subject text, amount numeric with explicit positive, maximum 9,999,999,999.99, and scale <= 2 constraints, currency fixed PLN, start_date/end_date date, and payment_cycle restricted to monthly/semiannual/annual. Required text is trimmed and nonempty; amount is finite, positive, within precision, with no silent rounding; end_date >= start_date. Enforce equivalent constraints at the database boundary. Allow authenticated SELECT of all records, INSERT only with created_by = auth.uid(), and no ordinary UPDATE/DELETE grants or policies. Deny anon access. Generate matching database types from the local schema.

#### 2. Validation and persistence boundary

**Files**: src/lib/contracts/validation.ts; src/lib/contracts/repository.ts; src/lib/supabase.ts; tests/contracts/validation.test.ts; tests/contracts/persistence.test.mjs; package.json

**Intent**: Give the UI one validated contract model and atomic retry semantics. Keep money exact and distinguish invalid input, missing records, conflicts, and unavailable storage.

**Contract**: Validate untrusted field types, calendar dates, cycle, optional email format, UUID, and text limits. Required name/category limits are 200 characters; address/subject 2,000; policy number 200; email 254; phone/tax ID 100. Optional blank strings become null. Accept plain decimal amounts using a dot or comma separator with at most two fractional digits; reject exponents, grouping, zero, negatives, overflow, and extra fractional digits. Carry decimal strings through the application, never floating-point arithmetic. Repository exposes create-or-return-identical, get-by-UUID, and bounded list operations using the caller's session. Resolve concurrent submission uniqueness atomically through INSERT conflict handling and subsequent authorized lookup, without granting UPDATE; normalize dates/amounts consistently before equality comparison. A conflicting payload returns a conflict result. Use Node's test runner with TypeScript tests compiled into an ignored test output directory via a dedicated test tsconfig; no additional framework is required.

### Success Criteria:

#### Automated Verification:

- Fresh local schema applies without missing seed errors: `npx.cmd supabase db reset --local`.
- Validation and persistence tests pass, including direct database constraints, anonymous denial, shared reads, forbidden update/delete, and concurrent identical retries: `npm.cmd run test:contracts`.
- Source types and lint pass: `npx.cmd astro check` and `npm.cmd run lint`.

**Implementation Note**: This phase has no manual gate; verification uses disposable local data only.

## Phase 2: Create and reopen contracts

### Overview

Connect persistence to a small employee workflow and align protected CRM responses with FR-001.

### Changes Required:

#### 1. Server routes and access

**Files**: src/pages/api/contracts/index.ts; src/pages/contracts/index.astro; src/pages/contracts/new.astro; src/pages/contracts/[id].astro; src/middleware.ts; scripts/smoke.mjs

**Intent**: Support validated creation and durable reopening while denying anonymous access consistently. Preserve entered values and the submission identifier when validation or storage fails.

**Contract**: GET /contracts lists shared records, GET /contracts/new renders entry, GET /contracts/<UUID> renders detail, POST /api/contracts accepts form data. Successful initial save or identical retry returns 303 to the same detail URL. Invalid input returns 422 with field errors and retained values; changed payload under an existing submission ID returns 409; missing valid UUID returns 404; malformed IDs return 404; storage failure returns a safe 503 with retry guidance. Anonymous dashboard, exact /contracts and descendants, and exact /api/contracts and descendants return 401 before business processing; avoid prefix collisions such as /contracts-extra. Page 401 includes a sign-in link, API 401 a safe error response. Cross-origin POST returns 403; configure same-origin checks consistently with Astro. Do not log customer payloads, passwords, tokens, or raw provider errors. Update existing smoke assertions for the deliberate 302-to-401 change in this phase.

#### 2. Employee interface

**Files**: src/components/contracts/ContractForm.tsx; src/components/Topbar.astro; src/pages/dashboard.astro; src/layouts/Layout.astro only if required for shared presentation

**Intent**: Let employees save and find their contracts without building unrelated management screens. Reuse styling and form patterns while providing accessible errors and exact money display.

**Contract**: Clearly label required/optional fields and amount as per invoice in PLN. Use required free-text insurance category plus description; optional policy number falls back to CRM reference. Display saved values, dates, cycle, policy number when supplied, and full CRM reference on detail. List shows identifier, customer, dates, cycle, and amount; use stable created_at descending plus id ordering, page size 25, and bounded pagination. Include empty state, New contract, and navigation back to list. Field labels and error descriptions associate programmatically; failures retain values, focus an error summary, and allow retry with the same submission ID. Disable repeated clicks for feedback, with database uniqueness providing correctness. Use server-rendered or React controls as appropriate; no global client-state framework.

### Success Criteria:

#### Automated Verification:

- Production build, type check, and lint pass: `npm.cmd run build`, `npx.cmd astro check`, and `npm.cmd run lint`.
- Existing auth smoke passes with HTTP 401 expectations against local preview: `npm.cmd run smoke`.
- Route tests cover creation redirect, retained validation values, conflict, missing detail, storage failure, anonymous paths, and cross-origin rejection: `npm.cmd run test:contracts`.

#### Manual Verification:

- Create and reopen a contract from the list after refresh; optional policy number and CRM-reference fallback display correctly.
- Keyboard entry, field errors, retained values, and retry feedback are usable; past, future, ended, and same-day contracts can be entered.

**Implementation Note**: After automated checks pass, pause for confirmation of manual criteria before Phase 3.

## Phase 3: Verify the complete flow

### Overview

Extend disposable integration coverage and document safe migration and verification steps.

### Changes Required:

#### 1. Integrated contract verification

**Files**: scripts/smoke-contracts.mjs; scripts/seed-local-smoke.mjs; tests/contracts/persistence.test.mjs; .github/workflows/ci.yml; package.json; eslint.config.js only if new test tooling requires scoped globals

**Intent**: Prove the saved contract survives the whole request/database path and is visible to another employee without exposing real customer data to test cleanup.

**Contract**: Add `smoke:contracts` and wire local CI to apply migrations before creating two confirmed fixture accounts and running tests against production preview. Both contract persistence tests and mutation smoke refuse non-loopback Supabase and app URLs before any writes. Test per-invoice amount 1200.00, all three cycles, optional blanks, category/description, historical/ended dates, equal start/end, invalid dates, amount precision/overflow, retry identity under concurrency, changed-payload conflict, and independent submissions with equal policy numbers. Compare exact persisted values, check second employee visibility, anonymous direct data denial, and no invoice creation. Preserve the existing hosted auth smoke as non-mutating. Test setup and teardown use disposable local fixtures only; service-role credentials remain confined to setup and never enter browser/application runtime.

#### 2. Migration and operation notes

**File**: context/changes/save-insurance-contract/verification-guide.md

**Intent**: Give implementation and release reviewers reproducible commands and a safe path to applying the additive schema.

**Contract**: Record local requirements, test environment variables by name only, migration preflight for the dedicated hosted project, migration-before-app ordering, manual checks, and rollback. An existing incompatible table or migration history must stop migration for reconciliation, never trigger a reset. Roll back application routes first and retain business tables/data; never use hosted db reset. Applying hosted migration or deploying follows the separately authorized release workflow. Record actual verification results during implementation, including unavailable Docker checks as unverified rather than passing.

### Success Criteria:

#### Automated Verification:

- Disposable integration tests and full contract smoke pass with two employees: `npm.cmd run test:contracts` and `npm.cmd run smoke:contracts`.
- CI configuration runs schema setup, contract tests, auth smoke, and contract smoke against local preview; workflow commands pass locally or in CI with evidence.
- Final lint, type check, and build pass: `npm.cmd run lint`, `npx.cmd astro check`, and `npm.cmd run build`.

#### Manual Verification:

- Two confirmed local employees reopen the same saved contract; signing out returns HTTP 401 for protected CRM pages with a usable sign-in link.
- Verification guide accurately describes migration preflight, retained-data rollback, and the absence of automatic invoices in S-01.

**Implementation Note**: Pause for manual confirmation before declaring the change implemented; do not mark manual checks complete from automated results alone.

## Testing Strategy

### Unit Tests:

Exercise validation predicates and exact normalization rather than UI implementation details. Include leap-day validity, impossible dates, equal date bounds, all three payment cycles, decimal precision, optional blanks, and maximum lengths. No date restriction based on today is allowed.

### Integration Tests:

Use real disposable PostgreSQL/Supabase and production-preview HTTP. Check database RLS and constraints independently of application validation. Concurrent identical submissions must yield one row and one canonical URL; changing input with the same identifier must fail without rewriting it. A new submission with equal business details remains valid. Retain auth smoke regression coverage.

### Manual Testing Steps:

1. Sign in and open Contracts from dashboard navigation.
2. Save a monthly contract with customer name/address, category/description, 1200.00 PLN, valid dates, and blank optional fields.
3. Confirm its generated reference, exact values, and absence of an invoice; reopen after refresh and from another employee session.
4. Save with an optional policy number and verify identification uses it while retaining the CRM reference.
5. Try invalid fields, ended dates, and equal date bounds; verify failures preserve entered values and valid historical records save.
6. Sign out and open contract page/API URLs directly; verify HTTP 401 and no record disclosure.

## Performance Considerations

Bound listing to 25 rows per page with deterministic database ordering. Index the ordering fields and unique submission identifier. No scheduler, cache service, realtime subscription, paid platform upgrade, or invented latency target is needed.

## Migration Notes

Use additive versioned migrations and generated local database types. Repository absence of tables is not evidence that the hosted database is empty. Verify hosted migration history/schema compatibility before release, retain existing auth users, and never copy historical credentials from foundation documents. Local resets apply only to disposable databases. Required execution tools are Node/npm, Supabase CLI, and a functioning Docker runtime; missing Docker blocks integration verification, not plan creation.

## References

- context/foundation/roadmap.md — S-01; S-02 owns the first automatic invoice.
- context/foundation/prd.md — FR-001, FR-002, Access Control, Business Logic.
- context/foundation/tech-stack.md — selected application and hosting stack.
- src/lib/supabase.ts:5; src/middleware.ts:18; scripts/smoke.mjs:46.
- .github/workflows/ci.yml:27; scripts/seed-local-smoke.mjs:7.
- Planning interview: seven explicit decisions and three approved phases, 2026-10-29.

## Progress

### Phase 1: Persist valid contracts

#### Automated

- [x] 1.1 Fresh local schema applies without missing seed errors: `npx.cmd supabase db reset --local`. — 7b3e1d3
- [x] 1.2 Validation and persistence tests pass, including direct database constraints, anonymous denial, shared reads, forbidden update/delete, and concurrent identical retries: `npm.cmd run test:contracts`. — 7b3e1d3
- [x] 1.3 Source types and lint pass: `npx.cmd astro check` and `npm.cmd run lint`. — 7b3e1d3

### Phase 2: Create and reopen contracts

#### Automated

- [x] 2.1 Production build, type check, and lint pass: `npm.cmd run build`, `npx.cmd astro check`, and `npm.cmd run lint`. — 4811a07
- [x] 2.2 Existing auth smoke passes with HTTP 401 expectations against local preview: `npm.cmd run smoke`. — 4811a07
- [x] 2.3 Route tests cover creation redirect, retained validation values, conflict, missing detail, storage failure, anonymous paths, and cross-origin rejection: `npm.cmd run test:contracts`. — 4811a07

#### Manual

- [x] 2.4 Create and reopen a contract from the list after refresh; optional policy number and CRM-reference fallback display correctly. — 4811a07
- [x] 2.5 Keyboard entry, field errors, retained values, and retry feedback are usable; past, future, ended, and same-day contracts can be entered. — 4811a07

### Phase 3: Verify the complete flow

#### Automated

- [x] 3.1 Disposable integration tests and full contract smoke pass with two employees: `npm.cmd run test:contracts` and `npm.cmd run smoke:contracts`. — de149dc
- [x] 3.2 CI configuration runs schema setup, contract tests, auth smoke, and contract smoke against local preview; workflow commands pass locally or in CI with evidence. — de149dc
- [x] 3.3 Final lint, type check, and build pass: `npm.cmd run lint`, `npx.cmd astro check`, and `npm.cmd run build`. — de149dc

#### Manual

- [x] 3.4 Two confirmed local employees reopen the same saved contract; signing out returns HTTP 401 for protected CRM pages with a usable sign-in link. — de149dc
- [x] 3.5 Verification guide accurately describes migration preflight, retained-data rollback, and the absence of automatic invoices in S-01. — de149dc
