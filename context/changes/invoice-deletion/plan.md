# Reversible invoice deletion implementation plan

## Overview and approval

Implement the human-approved policy: reversible logical deletion only for unapproved invoices outside replacement chains, retained period reservation, deliberate restore, unchanged future billing and immutable approved/cancelled history. HIGH complexity, zero substantive questions and these four phases were explicitly confirmed on 2026-12-23. Local implementation, verification, serial review and scoped commits are authorized. Main integration, publication, deployment and hosted writes are not.

## Current state and desired outcome

Baseline is local main `69ab29b432a63b879a26a7a0740ec6c151507c2b`; see [research.md](research.md). Existing scheduler existence checks and unique period indexes can retain deleted rows as reservations. Existing edit/regenerate/approve/replacement RPCs already reject states other than their required state. Invoice queries retain root identity and period pagination. Users will see an explicit Deleted, read-only record and a deliberate restore action, without treating it as cancellation or changing contract billing.

## Approach and boundaries

Introduce `deleted` invoice status and an append-only lifecycle audit table recording successful delete/restore transitions. Preserve invoice identity/business fields and all existing approval/cancellation/link data. Audit rows are written only by the authenticated security-definer transition RPC; no public direct writes. They follow their invoice for disposable administrator cleanup, without cascading to financial records. No extra invoice columns or framework are needed. Repeated commands reaching their target state do not update revision or add events. Stale transitions fail; approved/cancelled/chain participants are ineligible. Authenticated shared employee/admin authority remains unchanged.

Phase 3's separate `14bef80` worktree, draft, private probes and stopped work remain untouched and unused. This feature does not resume its concurrency/response-loss exercise. No contract retirement, hard purge, legal cancellation, scheduler cessation, source-map upload, real telemetry or archive/roadmap rewrite is included.

## Phase 1: Owned setup and database proof

### Changes Required

**Files:** new `supabase/migrations/20261223000100_invoice_deletion.sql`; functional RPC entry in `src/types/database.ts`; existing `tests/invoices/persistence.test.mjs`.

**Intent:** Provide a transactional state machine that retains the invoice and its period, with independent persisted-state evidence.

**Contract:** Add the deleted state while retaining original approval/cancellation invariants. `set_invoice_deleted(invoice_id, expected_revision, delete_requested)` checks authenticated identity, valid revision/action, locks the row, checks predecessor/successor eligibility, handles repeat/no-op states, validates the transition revision, changes only status/revision and inserts one audit event atomically. Restore returns to unapproved without changing financial fields. Direct mutation remains denied. Existing scheduler queries/indexes must not exclude deleted reservations.

Use only a fresh task-owned session-labelled disposable backend and current migrations. Verify all container/network identities, loopback gateway binding and API-created actor in the SQL database before writes. Do not use any existing research/Phase3 runtime. Reuse the reviewed local-stack helper with isolated generated bindings; preserve original runtime. Keep public/server Sentry DSNs blank at build and Worker runtime. No retained reset, hosted write or email.

### Success Criteria

- 1.1 Fresh owned backend, binding/identity guards and current migrations pass; unrelated runtime remains exact.
- 1.2 Persistence proves eligible delete/restore and repeat/stale handling, immutable business/history/approval/link state and audit cardinality; anonymous/direct/ineligible operations fail.
- 1.3 Legal outcomes under simultaneous deletion/restoration/approval requests preserve state invariants; scheduler catch-up retains the deleted period and creates later periods exactly as before.

## Phase 2: Repository, API and read model

### Changes Required

**Files:** `src/lib/invoices/repository.ts`, `http.ts`, `presentation.ts`; new `src/pages/api/invoices/[id]/deletion.ts`; corresponding invoice HTTP/presentation tests.

**Intent:** Compose the real RPC with private authenticated, same-origin deliberate confirmation and stable read-only deleted presentation.

**Contract:** Accept only action delete/restore and one reviewed revision; reject malformed/forged fields before persistence. Map missing/stale/ineligible/unavailable to established safe private responses; never emit provider payloads. Deleted invoice detail remains reachable; mutation actions stay disabled through both UI and real API/RPC guards. Root/period navigation shows a Deleted historical placeholder rather than a missing invoice or substituted later period. Normal repeated target-state responses are explicit no-ops.

### Success Criteria

- 2.1 Repository/API tests prove exact permitted command, authorization/origin/field/revision rejection and private safe status/error mapping.
- 2.2 Deleted reads and presentation preserve identity, snapshot and period; edit/regenerate/approve/replace remain unavailable through direct APIs.
- 2.3 Compiler and scoped lint pass without weakening existing R6 output/privacy or invoice tests.

## Phase 3: Confirmation and restoration UI

### Changes Required

**Files:** invoice detail, new `src/pages/invoices/[id]/delete.astro`, existing invoice components as necessary; one focused `tests/e2e/deletion-ui.spec.ts` using existing owned fixtures.

**Intent:** Expose deletion/restore honestly with review, Back, confirmation, clear reservation/billing explanation and historical navigation.

**Contract:** The review explains reversible logical deletion, period reservation and continuing future billing. Actions appear only for eligible saved state; financial data is never accepted from the browser. Back does not mutate. Actual confirmation lands on the same invoice with Deleted/read-only state, then deliberate restore returns to unapproved. Keep first-period and contract history links usable. Use semantic tokens and existing accessible primitives/locators.

### Success Criteria

- 3.1 Built application UI verifies review/Back/delete, reload/read-only action absence, same-identity restore and contract/history navigation with real API/DB fixtures.
- 3.2 Supported desktop browser evidence is recorded; no unsupported mobile claim, no shared/retained fixtures or hardcoded waits, and owned cleanup is asserted.
- 3.3 Existing copy-draft and replacement E2E scenarios remain green alongside the new scenario; retries/skips do not mask failures.

## Phase 4: Sensitivity, regressions, review and closeout

### Changes Required

**Files:** focused new assertions and scoped execution/review documents only, plus necessary fixes within this approved feature.

**Intent:** Prove protection against meaningful regressions and finish with restored production source, verified local commits and zero owned residue.

**Contract:** Use independently authored fixtures and full saved state, not generated output as expectations. A valid feature-specific deliberate break must reach the intended assertion: e.g. a valid delete transition that changes a protected business field, or a built UI behavior break. Capture exact source bytes/hashes and DB function definition/owner/ACL/config/security/constraint metadata before any temporary change. Restore unconditionally in `finally`, verify exact metadata/source parity, then obtain fresh green. No paused Phase3 harness/payload is used; no mutant is committed. A parse/build/setup failure is not sensitivity evidence.

### Success Criteria

- 4.1 Meaningful valid feature-specific business red and exact source/DB restoration followed by fresh focused green are documented.
- 4.2 Final compiler, invoice/contract regressions, replacement smoke, Astro check, lint/build and appropriate E2E results pass on final bytes with blank/fake telemetry; counts are actual, not assumed.
- 4.3 Full serial implementation review covers phases 1–4 with no unresolved material findings; disclose no independent/native/provider approval.
- 4.4 Scoped local commits, exact main/Builder/paused-Phase3/archive/index/runtime/ref preservation and zero owned fixture/service/probe residue are verified.

## Verification cookbook and failure boundary

Under separately guarded generated local bindings, use the installed compiler (`npx tsc -p tsconfig.contract-tests.json`), selected existing invoice persistence/HTTP test entrypoints, `npm run test:invoices`, `npm run test:contracts`, `npm run smoke:invoice-replacements`, `npx astro sync`, `npx astro check`, `npm run lint`, `npm run build` and `npx playwright test`. No install or provider operation is implied. Build/Worker bindings must have blank DSNs. Use the supported Browser panel only after its current guide and platform gates, if live inspection is required; Playwright verifies the E2E suite. Report viewport evidence literally.

Track allocated resources before uncertain responses; release owned request/DB handles before fixture teardown, verify counts, then remove only exact labelled containers/network. Surface cleanup failures without losing the primary failure. Stop on unclear ownership, unsupported policy, ineffective sensitivity, failed restoration or privacy leakage; do not weaken assertions or retry stopped Phase3 work. Node 24 versus CI 22 and inherited advisories remain explicit qualifications.

## References

- [Research](research.md); [brief](plan-brief.md); [planning review](reviews/plan-review.md).
- PRD FR-004–FR-008 and access model; invoice corrections, approval/replacement and effective history dispatcher migrations at baseline main.
- `context/foundation/test-stack.md`; existing invoice persistence observers, HTTP boundaries and browser fixtures.

## Progress

### Phase 1: Owned setup and database proof

#### Automated

- [x] 1.1 Fresh owned backend, binding/identity guards and current migrations pass; unrelated runtime remains exact. — 0ec1fc1
- [x] 1.2 Persistence proves eligible delete/restore and repeat/stale handling, immutable business/history/approval/link state and audit cardinality; anonymous/direct/ineligible operations fail. — 0ec1fc1
- [x] 1.3 Legal outcomes under simultaneous deletion/restoration/approval requests preserve state invariants; scheduler catch-up retains the deleted period and creates later periods exactly as before. — 0ec1fc1

### Phase 2: Repository, API and read model

#### Automated

- [x] 2.1 Repository/API tests prove exact permitted command, authorization/origin/field/revision rejection and private safe status/error mapping. — 979b0c5
- [x] 2.2 Deleted reads and presentation preserve identity, snapshot and period; edit/regenerate/approve/replace remain unavailable through direct APIs. — 979b0c5
- [x] 2.3 Compiler and scoped lint pass without weakening existing R6 output/privacy or invoice tests. — 979b0c5

### Phase 3: Confirmation and restoration UI

#### Automated

- [x] 3.1 Built application UI verifies review/Back/delete, reload/read-only action absence, same-identity restore and contract/history navigation with real API/DB fixtures. — 4a32e3c
- [x] 3.2 Supported desktop browser evidence is recorded; no unsupported mobile claim, no shared/retained fixtures or hardcoded waits, and owned cleanup is asserted. — 4a32e3c
- [x] 3.3 Existing copy-draft and replacement E2E scenarios remain green alongside the new scenario; retries/skips do not mask failures. — 4a32e3c

### Phase 4: Sensitivity, regressions, review and closeout

#### Automated

- [x] 4.1 Meaningful valid feature-specific business red and exact source/DB restoration followed by fresh focused green are documented. — 935003a
- [x] 4.2 Final compiler, invoice/contract regressions, replacement smoke, Astro check, lint/build and appropriate E2E results pass on final bytes with blank/fake telemetry; counts are actual, not assumed. — 935003a
- [x] 4.3 Full serial implementation review covers phases 1–4 with no unresolved material findings; disclose no independent/native/provider approval. — 935003a
- [x] 4.4 Scoped local commits, exact main/Builder/paused-Phase3/archive/index/runtime/ref preservation and zero owned fixture/service/probe residue are verified. — 935003a
