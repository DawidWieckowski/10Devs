# First Automatic Contract Invoice Implementation Plan

## Overview

Implement S-02: saved contracts receive their first due invoice automatically with correct customer and amount, once only. User approved future-date scheduling and existing-contract first-invoice backfill.

## Current State Analysis

S-01 is implemented and archived. Contract insertion and duplicate-submission recovery exist at src/lib/contracts/repository.ts:31–58. No invoice table or scheduler exists. The contract detail is the smallest display surface. Current smoke asserts no invoices. The workspace contains unrelated dashboard/toolkit edits; preserve them.

## Desired End State

Due contract saves atomically create one unapproved invoice snapshot visible after redirect. Future contracts wait until their start date in Europe/Warsaw, then a scheduled processor creates their first invoice without page traffic. Existing due contracts are processed in bounded batches with original due dates. Database uniqueness and snapshots protect concurrent retries and later edits.

### Key Discoveries:

- Due date is original contract start: PRD Business Logic; Europe/Warsaw already selected in infrastructure.md:93.
- Existing contracts use exact-decimal strings, RLS and unique submission IDs.
- Installed Cloudflare adapter exports @astrojs/cloudflare/entrypoints/server for custom fetch integration.
- User explicitly moved first-only scheduling into S-02; recurring periods and multi-period catch-up remain S-03.

## What We're NOT Doing

- Recurring invoices or multi-period catch-up; invoice edits, approval, regeneration or replacement.
- Payments, PDF, delivery, reminders, employee provisioning, contract amendment or dashboard restyling.
- Paid-service activation, hosted mutation testing, production migration or deployment.

## Implementation Approach

Use a database trigger for atomic already-due save behavior and a narrow service-role RPC for remaining due first invoices. Invoice snapshots and unique contract/due date are the consistency boundary. Preserve session-based application reads and the existing Astro fetch handler. Planner defaults: five-minute cron,100-record maximum, one batch per event, status unapproved.

## Phase 1: Generate the first invoice atomically

### Overview

Create durable invoice snapshots with exact amounts and transaction-safe uniqueness.

### Changes Required:

**Files**: supabase/migrations/<timestamp>_first_contract_invoice.sql; src/types/database.ts; src/lib/invoices/repository.ts; tests/invoices/persistence.test.mjs; package.json; existing fixture cleanup

**Intent**: Create durable invoice snapshots with exact amounts and transaction-safe uniqueness.

**Contract**: Add public.invoices: UUID id, contract_id FK, due_date, created_at, customer_name/address/email/phone/tax_id, insurance_category, insured_subject, policy_number, payment_cycle, amount, currency PLN, and status unapproved. Copy values into invoice-owned columns; never derive display from mutable contracts. Use unscaled numeric with explicit positive/max 9999999999.99/scale<=2 constraints, and unique(contract_id,due_date). Shared authenticated SELECT only; deny ordinary INSERT/UPDATE/DELETE and anonymous reads. An AFTER INSERT trigger creates the first invoice atomically when contract.start_date <= Europe/Warsaw current date; due_date is exactly start_date, including historical and end-date-equality contracts. No future invoice early. Internal generation helpers must have fixed empty search_path, qualified objects and revoked public execution. Invoice failure rolls back contract save. Read via amount::text. Extend existing Node test tooling without new frameworks; delete fixture invoices before their contracts. Cover snapshots, all cycles, concurrent save retries, access denial and injected-insert-failure rollback. No dashboard edits.

### Success Criteria:

#### Automated Verification:

- Fresh additive migrations apply to a disposable local database: `npx.cmd supabase db reset --local`.
- Invoice and contract regression tests pass: `npm.cmd run test:invoices` and `npm.cmd run test:contracts`.
- Types and lint pass: `npx.cmd astro check` and `npm.cmd run lint`.

## Phase 2: Show the first invoice

### Overview

Display the persisted first invoice on the existing contract detail page.

### Changes Required:

**Files**: src/pages/contracts/[id].astro; src/components/invoices/FirstInvoice.astro; src/lib/invoices/repository.ts; tests/invoices/presentation.test.ts; scripts/smoke-contracts.mjs

**Intent**: Display the persisted first invoice on the existing contract detail page.

**Contract**: Preserve the existing save redirect. Display invoice ID, original due date, unapproved status, customer snapshot, subject/category and exact PLN amount. A future-start contract has no invoice and a clear due-date state; already-due missing records and unavailable storage have explicit non-success states. Preserve HTTP401/no-store protection. Use existing semantic tokens and primitives without restyling dashboard. Replace old no-invoices smoke assertion with one-first-invoice snapshot assertions, second-employee reads, no early creation and retry identity. Preserve verified local-session binding before mutation and scoped fixture cleanup.

### Success Criteria:

#### Automated Verification:

- Build, types and lint pass: `npm.cmd run build`, `npx.cmd astro check`, and `npm.cmd run lint`.
- Invoice and contract tests pass: `npm.cmd run test:invoices` and `npm.cmd run test:contracts`.
- Local access and contract smoke pass: `npm.cmd run smoke` and `npm.cmd run smoke:contracts`.

#### Manual Verification:

- Save and reopen an already-due contract: one correct first invoice is visible to both employees.
- Save a future-start contract: no invoice exists early and the due date is clear.

**Implementation Note**: Pause for user confirmation of manual checks before advancing.

## Phase 3: Schedule and verify due invoices

### Overview

Automatically generate first invoices for future-start and existing contracts without employee traffic.

### Changes Required:

**Files**: supabase/migrations/<timestamp>_first_invoice_dispatch.sql; src/worker.ts; src/lib/invoices/scheduler.ts; wrangler.jsonc; tests/invoices/scheduler.test.ts; tests/invoices/persistence.test.mjs; scripts/smoke-invoices.mjs; .github/workflows/ci.yml; package.json; verification-guide.md

**Intent**: Automatically generate first invoices for future-start and existing contracts without employee traffic.

**Contract**: Wrap the installed Astro fetch handler with a custom Worker scheduled handler. A five-minute UTC cron calls a service-role-only generate_due_first_invoices RPC using trusted scheduled timestamp and batch limit clamped to100. Derive billing date explicitly in Europe/Warsaw. Deterministically select missing due first invoices, insert snapshots transactionally with conflict protection, and process only one bounded batch per invocation. Existing due S-01 contracts are included; retain original start due date. Do not perform unbounded migration backfill. Preview schedule disabled unless explicitly locally invoked; normal request paths never use service-role credentials. Scheduled environment reads SUPABASE_SERVICE_ROLE_KEY only for RPC, fails closed on missing config, and emits aggregate logs without personal data/secrets. Tests cover Warsaw midnight/DST, future dates, delayed historical first invoices, repeated/concurrent batches, exact amounts, batch bounds, and no recurring periods. Add test:invoices/smoke:invoices CI gates and actual built local scheduled-event smoke with loopback/project safety checks. Guide covers migration-before-app, scheduler-only secrets, activation, measured limits, disabling cron on rollback and preserving invoice data. Reconcile roadmap foundation scheduling note with the user-approved S02/S03 split without rewriting unrelated content.

### Success Criteria:

#### Automated Verification:

- Scheduled processing and all regression tests pass: `npm.cmd run test:invoices` and `npm.cmd run test:contracts`.
- Actual built scheduled-event and access smoke pass locally: `npm.cmd run smoke:invoices`, `npm.cmd run smoke`, and `npm.cmd run smoke:contracts`.
- Final build, types and lint pass: `npm.cmd run build`, `npx.cmd astro check`, and `npm.cmd run lint`.

#### Manual Verification:

- Invoke the local due event for an existing and a future-start contract; each receives one first invoice and retries add none.
- Review rollout guide: first-only scope, backfill, scheduler-only secrets and data-preserving rollback are explicit.

**Implementation Note**: Pause for user confirmation of manual checks before advancing.

## Testing Strategy

### Unit Tests:

Verify billing dates around Warsaw midnight and both DST transitions, bounded scheduler RPC input, missing credentials and safe presentation states using existing Node tooling.

### Integration Tests:

Use actual disposable PostgreSQL and local built Worker events. Cover atomic rollback, exact snapshots, restricted invoice writes, future-date behavior, existing-contract backfill, duplicate/concurrent processing, bounds and no second invoice periods. Preserve existing local data before resets or use an isolated stack.

### Manual Testing Steps:

1. Save a due contract and inspect the persisted invoice after refresh.
2. Verify shared read access and future pending state.
3. Invoke a due scheduled event locally and repeat it to prove uniqueness.
4. Review production activation and rollback guidance.

## Performance Considerations

Limit generation to100 snapshots per tick; subsequent ticks drain backlog. Use indexed missing/due selection and database transactions. Local timing does not establish production Free-tier headroom.

## Migration Notes

Use additive migrations and preserve existing data; do not edit archived artifacts. Rollout includes the first invoice of every existing due contract only. Production provisioning is a separate authorized release. Disable cron before application rollback and retain invoice snapshots.

## References

- context/foundation/roadmap.md: S-02/S-03.
- context/foundation/prd.md: US-01, FR-004, Business Logic and Access Control.
- context/foundation/infrastructure.md: Workers schedule and Europe/Warsaw.
- src/lib/contracts/repository.ts:31; src/pages/contracts/[id].astro:9.
- User-approved scope and phases in this conversation.

## Progress

### Phase 1: Generate the first invoice atomically

#### Automated

- [x] 1.1 Fresh additive migrations apply to a disposable local database: `npx.cmd supabase db reset --local`. — 2c2bc0f
- [x] 1.2 Invoice and contract regression tests pass: `npm.cmd run test:invoices` and `npm.cmd run test:contracts`. — 2c2bc0f
- [x] 1.3 Types and lint pass: `npx.cmd astro check` and `npm.cmd run lint`. — 2c2bc0f

### Phase 2: Show the first invoice

#### Automated

- [x] 2.1 Build, types and lint pass: `npm.cmd run build`, `npx.cmd astro check`, and `npm.cmd run lint`. — 7c0f9a9
- [x] 2.2 Invoice and contract tests pass: `npm.cmd run test:invoices` and `npm.cmd run test:contracts`. — 7c0f9a9
- [x] 2.3 Local access and contract smoke pass: `npm.cmd run smoke` and `npm.cmd run smoke:contracts`. — 7c0f9a9

#### Manual

- [x] 2.4 Save and reopen an already-due contract: one correct first invoice is visible to both employees. — 7c0f9a9
- [x] 2.5 Save a future-start contract: no invoice exists early and the due date is clear. — 7c0f9a9

### Phase 3: Schedule and verify due invoices

#### Automated

- [x] 3.1 Scheduled processing and all regression tests pass: `npm.cmd run test:invoices` and `npm.cmd run test:contracts`. — fa4ac17
- [x] 3.2 Actual built scheduled-event and access smoke pass locally: `npm.cmd run smoke:invoices`, `npm.cmd run smoke`, and `npm.cmd run smoke:contracts`. — fa4ac17
- [x] 3.3 Final build, types and lint pass: `npm.cmd run build`, `npx.cmd astro check`, and `npm.cmd run lint`. — fa4ac17

#### Manual

- [x] 3.4 Invoke the local due event for an existing and a future-start contract; each receives one first invoice and retries add none. — fa4ac17
- [x] 3.5 Review rollout guide: first-only scope, backfill, scheduler-only secrets and data-preserving rollback are explicit. — fa4ac17
