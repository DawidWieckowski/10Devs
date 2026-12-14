# Replacement failure observability implementation plan

## Overview

Fix only audited P1: preserve safe API failure and add a useful privacy-safe local Worker error signal. The human has authorized execution and author serial reviews; no material domain decision remains.

## Current State Analysis

The immutable audit at `2bb23d5` observed backend, transport and malformed-result failures returning real 503 with zero Worker logs. Expected stale/validation and success controls returned 409/422/303. Production monitoring is unknown. Existing R6 tests prohibit raw diagnostics and must remain unchanged.

## Desired End State

One error-level structured event identifies the fixed operation, bounded stage/category and validated upstream status for each unexpected failure. No raw payload, error, identifier or secret enters that event. Safe 503/body/private headers stay unchanged; expected auth/validation/domain outcomes and success emit no failure event. The same built-Worker catalog proves before/after behavior, with production delivery explicitly unverified.

## What We're NOT Doing

No P2 middleware/Auth change, external tracker/account/configuration, production telemetry event, new DB behavior, browser test, generalized logging framework, main integration, canonical ledger, archive, CI change or publication.

## Implementation Approach

Follow the existing real-SDK composition pattern and local built-Worker harness. Keep a small reporter accepting only typed literal stage/category and numeric status; never pass raw errors into it. Repository failures and the HTTP callback catch own separate paths so one failure does not produce duplicate events.

## Phase 1: Regression before fix

### Changes Required

**Files:** `tests/invoices/observability.test.ts`, `package.json` test-script registration; audit/change documents.

**Intent:** Independently require the operational signal while preserving privacy and status contracts.

**Contract:** Real SDK fake backend/transport, malformed results, exceptional callback; exact event fields/count, generic 503, quiet expected conditions and success. Compile successfully and demonstrate the intended missing-event assertion red before production edits. Retain the six-case built baseline harness.

### Success Criteria

#### Automated Verification

- Compiler passes and the new selected regression fails the intended missing-event assertion against baseline code.

#### Manual Verification

- Author reviews independent event/status/privacy oracle and baseline audit identity.

## Phase 2: Bounded fix and sensitivity

### Changes Required

**Files:** `src/lib/invoices/replacement-diagnostics.ts`, `repository.ts`, `http.ts`; new regression and retained throwaway probe copy.

**Intent:** Emit the minimum safe unexpected-failure signal without changing business/API behavior.

**Contract:** Fixed event/operation, literal stage/category, integer HTTP status or zero. Distinguish RPC versus transport, invalid returned payload and unexpected exceptions without raw diagnostic inspection. Keep existing result shapes and privacy tests. Copy exact changed source to the retained probe, build, and run the same six catalog cases after fix. A logging-loss production mutant must build successfully, fail the intended signal assertion, then restore exact source bytes/hash in finally and return green.

### Success Criteria

#### Automated Verification

- Focused composition and unchanged R6 tests pass; the same built Worker catalog has safe failure events and quiet controls.
- Valid built logging-loss mutant is detected; exact bytes/hash restore and focused regression returns green.

#### Manual Verification

- Author reviews event ownership, deduplication, safe fields and actual Worker-log evidence.

## Phase 3: Regression, review and preservation

### Changes Required

**Files:** Change execution/review documents and one consolidated human evidence artifact.

**Intent:** Verify narrow fix and close safely without main integration.

**Contract:** Compiler, Astro check, lint/build, full invoice/contract regression and replacement smoke on owned disposable data; final clean focused regression. Preserve main bytes/status/raw index/archives/runtime/refs and prior evidence. Assert fixture/DDL cleanup and stop owned services. Retain probe source/logs for reproducibility. Full serial plan/safety review discloses no independent/native approval.

### Success Criteria

#### Automated Verification

- Full relevant regression/static/build/smoke and final focused gates pass with owned cleanup.
- Fresh protected-state comparison passes; worker commits contain only approved files, with no mutant.

#### Manual Verification

- Full serial review has no unresolved material finding; production delivery remains explicitly unverified.

## Testing Strategy

New composition assertions test event content/quietness, not a duplicate generic-error-only check. Reuse existing HTTP/scheduler R6 tests unchanged. Built probes use actual API wire responses and `createTestHarness().getLogs()`, a local fake service, no DB and the identical baseline catalog. Full real persistence/smoke reuses the established owned-stack safety recipe, explicit environment loading, temporary gateway capacity and Auth issuer settings. No tests are silently skipped or retried.

## References

- [Research](research.md) and [baseline audit](../../audits/observability/2026-12-14_invoice-cancellation-replacement.md).

## Progress

### Phase 1: Regression before fix

#### Automated

- [x] 1.1 Compiler passes and the new selected regression fails the intended missing-event assertion against baseline code. — 63442bd

#### Manual

- [x] 1.2 Author reviews independent event/status/privacy oracle and baseline audit identity. — 63442bd

### Phase 2: Bounded fix and sensitivity

#### Automated

- [x] 2.1 Focused composition and unchanged R6 tests pass; the same built Worker catalog has safe failure events and quiet controls. — 842c1c6
- [x] 2.2 Valid built logging-loss mutant is detected; exact bytes/hash restore and focused regression returns green. — 842c1c6

#### Manual

- [x] 2.3 Author reviews event ownership, deduplication, safe fields and actual Worker-log evidence. — 842c1c6

### Phase 3: Regression, review and preservation

#### Automated

- [x] 3.1 Full relevant regression/static/build/smoke and final focused gates pass with owned cleanup. — 1748eb6
- [x] 3.2 Fresh protected-state comparison passes; worker commits contain only approved files, with no mutant. — 1748eb6

#### Manual

- [x] 3.3 Full serial review has no unresolved material finding; production delivery remains explicitly unverified. — 1748eb6
