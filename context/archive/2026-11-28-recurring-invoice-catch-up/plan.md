# Recurring Invoice Catch-up Implementation Plan

**Draft for review.** The implementation candidate already exists in local commit `f40fce2`, based on `01645af`. Adopt the candidate in place after plan approval and change code only where a reproduced acceptance gap requires it. Historical test evidence informs this draft. The Progress section records checks performed through the approved plan.

## Overview

Deliver roadmap S-03 after S-02. An employee can see a separate invoice for every due monthly, semiannual or annual contract period, including periods missed during downtime. Earlier invoices can remain unapproved while later invoices are generated.

## Current State

S-02 creates the first invoice on a due contract save and provides a bounded scheduled dispatch for future starts and missing first invoices. The candidate extends the same five-minute Worker schedule to recurring periods, adds employee-visible recurring history to the contract page, and retains the S-02 trigger and first-period RPC. The code already passed the invoice and contract suites and a built Worker smoke run on a disposable Supabase project.

## Desired End State

Each missing invoice is generated with its original Warsaw billing date, through the contract end date inclusive. The original start day determines each payment date. A shorter month clamps the date to its last day, and the next period returns to the original start day where possible. Existing invoice identities and snapshots are preserved. Employees can read every generated snapshot on the contract page.

## Scope

This phase covers scheduled generation, downtime recovery, employee invoice history and local verification. Contract amendments, invoice edits and approval actions, payments, PDF generation, hosted changes and release work belong outside this plan. Use synthetic fixtures and a separate local Supabase project ID and ports for all mutation tests. The retained Supabase database is outside the test target.

## Implementation Approach

Use the existing scheduled Worker handler and privileged RPC boundary. PostgreSQL derives each due date from the original start date and period offset, inserts the missing snapshots in due-date order, and enforces uniqueness by contract and due date. The authenticated contract detail route reads snapshots through existing employee access controls and uses a due-date cursor for recurring history.

## Phase 1: Adopt and verify recurring invoice catch-up

### Overview

Reconcile the existing candidate with S-03 and run the local acceptance checks under the approved plan.

### Changes Required

#### 1. Recurring database dispatch

**Files**: `supabase/migrations/20261111000300_recurring_invoice_dispatch.sql`, `src/types/database.ts`, `tests/invoices/persistence.test.mjs`

**Intent**: Recover any missing due period while preserving existing snapshots and restricting dispatch to the service role.

**Contract**: `public.generate_due_invoices(scheduled_at timestamptz, batch_limit integer default 100)` returns the number inserted, with up to 100 inserts per invocation. It uses Europe/Warsaw dates, original-start month offsets of 1, 6 or 12, and an inclusive end date. Existing period rows suppress duplicates regardless of approval status. Concurrent runs and retries converge using an advisory transaction lock and the existing unique constraint.

#### 2. Scheduled dispatch and failure visibility

**Files**: `src/worker.ts`, `src/lib/invoices/scheduler.ts`, `wrangler.jsonc`, `tests/invoices/scheduler.test.ts`, `scripts/smoke-invoices.mjs`

**Intent**: Run recurring catch-up on the existing five-minute cadence with a bounded request and visible failures.

**Contract**: A tick passes its event timestamp to the recurring service-role RPC and logs billing date and inserted count on success. A failed request logs a sanitized failure and rejects the scheduled event. The schedule runs independently of employee visits. Later ticks resume recovery from missing periods.

#### 3. Employee invoice history

**Files**: `src/pages/contracts/[id].astro`, `src/lib/invoices/repository.ts`, `src/lib/invoices/presentation.ts`, `src/lib/contracts/validation.ts`, `scripts/smoke-invoices.mjs`

**Intent**: Let an authenticated employee inspect generated invoices, including recovered periods.

**Contract**: Keep the S-02 first-invoice panel and existing snapshot presentation. List later snapshots in due-date order in pages of ten with a validated due-date cursor and explicit unavailable feedback. Preserve numeric amounts as exact text.

### Success Criteria

#### Automated

- Invoice suite passes on disposable Supabase, covering all cycles, missing periods, unapproved predecessors, end-date inclusion, retry safety, snapshot integrity and permissions. Run `npm run test:invoices`.
- Contract regression suite passes on the same disposable Supabase project. Run `npm run test:contracts`.
- Lint passes. Run `npm run lint`.
- Astro type checks pass. Run `npx astro check`.
- Worker builds against disposable loopback bindings. Run `npm run build`.
- Built scheduled Worker generates and displays recovered invoice snapshots, creates a future first invoice on time and preserves existing IDs on retry. Run `npm run smoke:invoices`.

#### Manual

- In the disposable application, sign in as an employee and inspect a seeded contract with more than ten recurring snapshots. Use the next-page and first-page links and verify exact amounts, stable ordering and snapshot details across pages.
- On a dedicated disposable Worker, make the invoice RPC unavailable for one scheduled event, confirm the sanitized failure log and failed event outcome, then restore the binding and confirm the next successful event recovers the missing period once. Confirm both results before closing the phase.

## Acceptance Coverage and Review Decisions

| Acceptance | Candidate and prior evidence | Review gap |
| --- | --- | --- |
| Monthly, semiannual and annual dates anchor to start day, clamp short months and respect the inclusive end date | SQL migration and recurring persistence test cover January 31, leap day, end-date equality and a due date after expiry. Warsaw midnight and DST have scheduler tests. | The five-minute cadence is a candidate decision for local acceptance. The historical smoke manually dispatched built Worker events. |
| One invoice per missed period, even while earlier invoices are unapproved | Recurring persistence test exercises concurrent batches and draining, with the first snapshot unapproved and its ID preserved. Built smoke recovers three monthly periods and retries. | Approval actions are introduced in S-06. Current verification exercises unapproved predecessors. |
| Customer and exact amount come from the contract, existing snapshots survive retries, and access is scoped to employees | Persistence checks exercise RLS, exact amount and snapshot identity. The built Worker smoke signs in and finds every recovered snapshot by its invoice ID. | The prior three-period smoke did not exercise the second history page. |
| Scheduled failures are visible and recovery resumes | Worker logs sanitized failure and rejects on RPC errors. Scheduler tests cover failed requests and invalid responses. | Prior smoke exercised successful events. Confirm built Worker failure visibility and recovery with the disposable scenario. |

Prior disposable Supabase run on the candidate reported 20 invoice tests, 31 contract tests, eight built scheduled-event smoke checks, and a successful build. Worktree lint and Astro check passed with two scheduler console warnings and two existing Supabase API deprecation hints, respectively. The retained database was checked read-only before and after the run, and the S-03 RPC remained absent there.

Review decision requested: approve the candidate as the starting point and the two manual scenarios as the remaining acceptance checks, or revise those criteria before executing 10x-implement. Hosted cron validation would require a separate release decision.

## References

- [PRD](../../foundation/prd.md), US-01, FR-004 and invoice scheduling rules.
- Roadmap S-03 at `D:/Project/10Devs/context/foundation/roadmap.md`, read as source context.
- [S-02 plan](../first-automatic-contract-invoice/plan.md), first-period baseline and Worker cadence.
- Local implementation candidate `f40fce2`.

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append a commit SHA when a step lands. Do not rename step titles.

### Phase 1: Adopt and verify recurring invoice catch-up

#### Automated

- [x] 1.1 Run invoice suite on disposable Supabase — 1feeb8a
- [x] 1.2 Run contract regression suite on disposable Supabase — 1feeb8a
- [x] 1.3 Run lint — 1feeb8a
- [x] 1.4 Run Astro type checks — 1feeb8a
- [x] 1.5 Build the Worker with disposable loopback bindings — 1feeb8a
- [x] 1.6 Run built Worker scheduled invoice smoke — 1feeb8a

#### Manual

- [x] 1.7 Confirm employee recurring invoice pagination and snapshot details — 1feeb8a
- [x] 1.8 Confirm scheduled Worker failure visibility and catch-up after recovery — 1feeb8a
