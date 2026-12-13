# Cancellation and replacement failure privacy implementation plan

## Overview

Protect one selected R6 scenario for failed cancellation/replacement commands: private dependency diagnostics must not escape through returned failure forms, unexpected caller errors or console output. The human authorized implementation after the saved research/planning gate. All three phases are now implemented and locally verified; production remains unchanged, and main integration and guide edits remain unauthorized.

## Current State Analysis

This isolated branch, `orchestrator/scheduler-privacy/phase-one-gap-research`, starts at integrated main `c4e1e01b9ae27d663b8d19d3b6c4130084392b05`. Canonical Phase 1 remains partial. The completed scheduler scenario is retained unchanged.

`tests/invoices/http.test.ts:392–405` feeds replacement result kinds into the HTTP helper. Its 503 status assertion does not exercise provider error translation or capture diagnostics. The real route composes `submitInvoiceReplacement` and `cancelAndReplaceInvoice`, which invokes Supabase RPC (`src/pages/api/invoices/[id]/replace.ts:5–15`; `src/lib/invoices/repository.ts:176–201`). The returned safe form becomes Astro locals and is rendered later; this proposal tests the former boundary only.

Research compared actual R5 provisioning, spoofing, forged-field, direct-write and approved-history assertions. Those inspected protections already have meaningful coverage and are not duplicated here. Source-backed ranking and limits are in [research.md](research.md).

## Desired End State

Real HTTP helper, repository and SDK tests demonstrate generic visible failure without private diagnostic escape for a hostile RPC error response and transport rejection. A success control proves the same composition can issue the intended command and return a safe successor redirect. Deliberate regressions are detected, exact production bytes restored, and focused compatibility checks pass. Executed results and completion state are recorded below.

### Key Discoveries:

- Independent oracle: canonical `context/foundation/test-plan.md:39,50` and S-07 safe-error contract at `context/archive/2026-12-06-cancel-and-replace-approved-invoice/plan.md:46`.
- The installed SDK supports per-client `global.fetch` and `accessToken`; no production seam is needed (research §3).
- The inspected SDK does not retry POST under its current retry policy. Keep request-count assertions scoped to this RPC and verify installed interfaces during setup.
- Existing `tests/invoices/http.test.ts` is already compiled and selected in the invoice CI command. No script/config change is necessary.

## What We're NOT Doing

No new framework/dependency, permanent production behavior change, actual RPC/network/authentication, DB, Docker, browser/e2e, Astro route rendering or hosted telemetry proof. No persisted no-change/rollback claim follows from a fake response. No duplicate S-08 smoke, ownership restriction, scheduler rewrite, broad R5/R6 closure, later-rollout advancement, guide edit, main integration, push, PR, deployment or archive. Only scoped local test/documentation commits are authorized. If later work finds a genuine production defect, report it and the smallest proposed fix before changing behavior.

## Implementation Approach

Implementation appends a tight test group to `tests/invoices/http.test.ts`, leaving existing assertions intact. Invoke real `submitInvoiceReplacement` with a callback into real `cancelAndReplaceInvoice` and a real installed Supabase client. Mock outbound fetch and console sinks only, not the helper, repository or RPC method. Use fixed synthetic IDs, a loopback URL, public-key fixture and private bearer/diagnostic canaries. Use a per-client fake fetch with no default-transport fallback and a global network-denial guard as a backstop.

All material product choices were resolved by the accepted Phase 1 requirements and research. The saved plan originally stopped at the research/planning gate; the human later approved all three phases and local commits without routine pauses. Implementation and review are serial. Automatic guide reconciliation and main integration remain outside authorization.

## Critical Implementation Details

The SDK may translate rejected Errors into structured error fields before the repository sees them. Inspect raw console arguments recursively and explicitly include Error message, stack and cause with cycle protection; avoid `JSON.stringify(Error)` blindness. Capture from client construction until the awaited helper call settles, restore context-owned mocks in `finally`, and check original identities after both normal and intentionally failing fixture callbacks. Cases sharing console/global state must run sequentially.

Never forward private fixture diagnostics to real sinks or assertion dumps; report only case/sink/boolean results. Only the fake RPC authentication headers may receive the synthetic bearer. Do not load credential/session files, use a service-role key, or treat synthetic identity as real authorization evidence. The SDK's `accessToken` hook supplies a fixed fake token without a sign-in call; disable persistence/refresh and do not create background auth work.

## Phase 1: Existing runner and hermetic observation setup

### Overview

Establish safe execution and trustworthy observation before testing business failures.

### Changes Required:

**File:** `tests/invoices/http.test.ts`.

**Intent:** Add minimal test-local fixtures and capture support using existing Node test-context mocks and installed Supabase SDK. Confirm existing dependency files and version interfaces without adding packages. If required dependencies are absent, report the setup prerequisite instead of silently installing or changing infrastructure.

**Contract:** Verify the compiler command `npx tsc -p tsconfig.contract-tests.json` and focused command `node --test .test-build/tests/invoices/http.test.js` during future execution. The per-client fake fetch records the RPC and cannot fall through. A global denial guard makes an unexpected default fetch fail locally. Capture the twelve output sinks used by the existing scheduler observer pattern (log/info/warn/error/debug/trace/dir/dirxml/table/assert/group/groupCollapsed), without importing a test file or introducing a shared framework. Restore console and the denial guard unconditionally. Prove capture of separate Error message/stack/cause canaries, nested objects and cycles, and prove cleanup when a fixture callback throws an assertion error.

**Behavior asserted:** Private diagnostic fields are visible to the observer without real output or network; global mocks recover on both exit paths.

**Regression caught:** Blind Error capture, accidental outbound fallback, shared-global overlap or a persistent mock after failure.

**Research source:** Research §3 and the existing runner/SDK interface anchors.

**Boundary/error:** Synthetic failing callback, non-enumerable Error fields, nested cause and cyclic arguments.

**Anti-pattern avoided:** Framework migration, real credentials, orphaned async work and mocking the subject.

### Success Criteria:

#### Automated Verification:

- Existing HTTP baseline and test-local setup compile and pass with no external requests or dependency changes.
- Observer sensitivity and restoration after successful and failing fixture callbacks pass.

Manual verification: N/A; no UI or external infrastructure belongs to this boundary.

## Phase 2: Real failure composition and permitted success control

### Overview

Exercise the missing application composition while keeping external effects fake.

### Changes Required:

**File:** `tests/invoices/http.test.ts`.

**Intent:** Add two failure representatives and one positive control, following the existing confirmation-command convention. Keep previously adequate authentication/forged-field tests unchanged.

**Contract:** Send valid same-origin confirmation with a fixed user ID, invoice ID and reviewed revision. The callback calls real `cancelAndReplaceInvoice` using real `createClient<Database>` with custom fetch and synthetic token. Failure A returns a real Response with HTTP 503 and PostgREST-style message/details/hint containing distinct private/customer canaries. Failure B rejects fetch with an Error carrying distinct private message/stack/cause. Both must settle to a 503 form with safe nonempty guidance and `reloadRequired: true`, no success response/Location, no private canaries or raw provider objects in form/console/unexpected thrown Error, and one intercepted RPC POST. Assert privacy across the whole returned state rather than only its message property.

The success control returns a real successful JSON response with `{ kind: "replaced", replacement_id: <fixed valid synthetic successor UUID> }`. Require a 303 to that successor and private/no-store on the helper response. Verify RPC endpoint, POST body containing exactly invoice ID/revision, one request, and the synthetic bearer confined to allowed auth headers rather than response body, Location, form, console, RPC URL or command body. Do not assert exact SDK error text, incidental stack lines or an exact generic application message.

**Behavior asserted:** Failed replacement remains visibly unavailable and private; a valid successful command still yields the expected successor navigation.

**Regression caught:** Raw provider diagnostic logging/reflection, swallowed failure/false redirect, or privacy tests that suppress useful success behavior.

**Research source:** Research §1 coverage gap, §2 real path and safe-form handoff, §3 permitted audience and independent oracle.

**Boundary/error:** Hostile HTTP provider error versus rejected transport Error/cause; positive allowed output.

**Anti-pattern avoided:** Status-only failure tests, implementation-derived oracle, duplicated S-08 checks and fake persistence claims.

### Success Criteria:

#### Automated Verification:

- Both real-composition failure cases prove visible 503 failure, private diagnostics and one fake RPC attempt.
- The successful control proves the permitted command/authentication boundary and safe successor redirect.

Manual verification: N/A; final rendered HTML/headers and real authority are explicitly outside this test.

## Phase 3: Failure sensitivity, focused gates and scoped recipe

### Overview

Demonstrate that new assertions detect meaningful regressions, restore source exactly, and record only measured scope.

### Changes Required:

**Files:** `tests/invoices/http.test.ts`, this change's `plan.md`/`change.md`; `src/lib/invoices/repository.ts` and `src/lib/invoices/http.ts` for temporary experiments only.

**Intent:** Validate the diagnostic and visible-failure assertions, then run relevant existing compatibility gates. Record commands and actual counts in a change-local recipe. Keep the canonical guide unchanged unless a later explicit scope authorizes applying the ledger proposal.

**Contract:** Begin green. Save exact bytes and SHA-256 for both production files in system temp. Experiment A adds raw provider-error logging only inside `cancelAndReplaceInvoice`; compile and require nonzero test exit specifically for the console-canary assertion in the hostile-response case. Restore in `finally`, verify exact hash, recompile and require green. Separately, experiment B changes only `submitInvoiceReplacement`'s selected unavailable branch to a success redirect; require the explicit visible-failure assertion to turn red, then restore exact bytes/hash and require green. Log experiment output to temp without streaming raw fixtures. Compile/setup failures, unrelated assertions or a repository rethrow still sanitized by HTTP are not valid sensitivity evidence.

After restoration run `npx tsc -p tsconfig.contract-tests.json`, `node --test .test-build/tests/invoices/http.test.js`, `node --test .test-build/tests/invoices/*.test.js tests/invoices/local-targets.test.mjs`, `npm run test:contracts:unit`, `npx astro sync`, `npx astro check`, `npm run lint`, and `npm run build`. Use existing local runtime; record Node 22 availability instead of installing unrelated infrastructure. Keep Wrangler logs in temp and metrics disabled; use synthetic public build bindings and no service key. Do not run full persistence commands or actual smokes. Record existing unrelated warnings separately. Verify production diff is empty, source hashes restored, original tests retained, and main guide/toolkit/archive snapshots unchanged. No mutation or temp log enters change documentation as raw sensitive content.

**Behavior asserted:** Privacy and visible-failure regressions turn red for intended reasons; restored behavior and existing neighboring tests/static/build checks remain green.

**Regression caught:** False-green assertions, unreverted experiments and SDK/test integration drift.

**Research source:** Research §4 deliberate-break feasibility and scope limits; canonical guide §5 gates.

**Boundary/error:** Experiment interruption, unexpected compile/setup failures and defense-in-depth sanitization.

**Anti-pattern avoided:** Coverage-only confidence, irrelevant red counted as protection, retained-state tests and broad rollout closure.

### Success Criteria:

#### Automated Verification:

- Raw-error logging and false-success experiments each fail their intended assertion, then exact restored source compiles and passes.
- Focused HTTP/invoice/contract regressions, Astro types, lint and build pass with actual results recorded and no production diff.
- Change-local recipe records the measured protection, restoration and limits; any ledger delta remains proposed until separately authorized.

Manual verification: N/A; no manual UI, hosted or persistence gate is claimed here.

## Execution Notes

The human authorized implementation of all three phases and scoped local commits on 2026-12-13 after the research/plan-only gate. Earlier planning-only prose records that earlier gate. Phase blocks remain the approved contract; the canonical guide stays untouched. Implementation and review run serially without independent approval. Phase 1 baseline passed 14/14 HTTP tests; after setup, compiler, focused eslint and 15/15 HTTP tests pass. Existing locked dependencies are reused without installation or lockfile change. Runtime is Node 24.22.0 / npm 11.19.1; no readily available Node 22 command/version manager was found. Observation detects Error message/stack/cause and raw identity, blocks default fetch and restores globals after both normal completion and an intentionally thrown fixture assertion.

Phase 2: real helper/repository/SDK failure and success controls pass. Focused HTTP suite: 19/19 runner nodes (18 leaf tests and one parent); compiler and focused eslint pass. The two dependency-failure representatives remain visible generic 503 forms with no private output; the success control proves exact RPC command/auth boundary and safe 303 successor navigation. Per-client transport handled one request per case, with zero default-fetch attempts. Original helper tests remain intact. Guarded production sensitivity checks remain scheduled for Phase 3.

Phase 3: separate raw-error logging and false-success experiments both compiled successfully (exit 0) and each produced test exit 1 in the new hostile-RPC case. The intended assertions were `replacement console diagnostic privacy (error)` and `replacement failure remains a visible 503 form`, respectively. After each experiment, finally restored both exact saved source files, verified their hashes, recompiled and passed the entire HTTP suite 19/19. Detailed experiment output stayed in system temp and was not streamed or committed.

Restored SHA-256: repository.ts `2C231792AAC68AF06C77804A17BE87EC290872585F8AB268399847B4E56399B9`; http.ts `BCC80A9237F653C7E314DB9DB9B4B5720F7DA12CEC07A50E18EE9CFF88264B42`. Final planned gates pass: HTTP 19/19 nodes, focused invoice 64/64 nodes including the unchanged scheduler tests and pre-request refusal guards, contract units 20/20, contract-test compiler, Astro sync/check, lint and local build. Astro check reports 94 files, 0 errors, 0 warnings and 7 existing hints. Lint reports 0 errors and 6 existing source warnings. Build used synthetic public bindings, no service key, temp Wrangler logs and disabled metrics. No real application transport or persistence flow ran.

Preservation checks: all 117 protected main toolkit/instruction/guide/archive hashes, main HEAD/status/index entries, and all 73 protected worker file hashes match the initial implementation snapshot. The latter covers 66 production files, existing scheduler tests and research/change docs, accepted new research and the prior scheduler review artifact. Original 14 HTTP test bodies match the saved baseline. The canonical guide and proposed ledger delta remain untouched. Review/evidence is kept in the existing replacement-failure-privacy-planning.md session artifact; it is serial/local and does not provide independent approval. No broad R6 or parent rollout completion is claimed.

## Scoped Local Recipe

Reuse installed locked dependencies. Run `npx tsc -p tsconfig.contract-tests.json` then `node --test .test-build/tests/invoices/http.test.js`. The existing invoice CI script already selects this file. The added coverage consists of an observer/setup check, two upstream failure subtests, and a success control (four new leaf tests plus one parent node; final HTTP suite 19 nodes).

Construct the real Supabase client inside the observation scope with per-client fake fetch, a synthetic fixed accessToken hook, disabled session persistence/refresh and a loopback URL. Invoke the real HTTP helper and repository. Use a no-fallback recording fake transport and a global default-fetch denial guard. Capture raw console arguments without forwarding; inspect message/stack/cause and nested/cyclic values. Restore test-context mocks in finally, checking identity, including after a controlled AssertionError. Await cases sequentially and retain Node file isolation.

Assert a whole-state private-value exclusion and visible generic 503/reload for hostile HTTP and transport failures. Assert one RPC POST containing exactly invoice ID/revision. The private synthetic bearer belongs only in the fake Authorization header. The successful fake JSON response must produce a safe private/no-store 303 successor redirect, without implying any persisted successor or real authorization.

For sensitivity, save both production files as exact bytes plus SHA-256 in temp. Independently add raw repository error logging and replace the selected HTTP unavailable result with a success redirect. Require compiler success and the intended new assertion failure, capture output to temp, restore both files in finally, verify hashes and require restored compiler/HTTP green after each. Do not retain mutants or infer a leak from a repository rethrow still sanitized by HTTP. Finish with the Phase 3 focused regression/type/lint/build commands. Record runtime differences and existing warnings honestly. Keep ledger changes proposed and do not run actual persistence/smoke/browser flows for this boundary.

## Testing Strategy

One test file, two representative upstream failures, one positive control and setup safety checks. Retain the real application/SDK chain; replace external effects only. The existing CI selection already includes this file. No CI configuration change is planned. Final counts must be measured during future execution, not inferred from the previous scheduler work.

## Performance Considerations

No production change or application network activity. Sequential in-memory cases should not wait for retries/timeouts. If installed SDK behavior contradicts the inspected POST contract, report the mismatch before broadening the test.

## Migration Notes

No schema, data or runtime migration. Permanent changes are tests and accompanying change documentation only. Verification mutations were restored immediately from saved bytes; any future experiments must do the same, including on failure. Existing shared employee access remains allowed.

## Proposed Ledger Delta — Not Applied

After separate guide-write authorization, append a selected-scenario entry under the current Phase 1 ledger and §6.1 recipe: link this change; name the real helper/repository/SDK failure composition and synthetic outputs inspected; record measured tests, intended mutation failures and limits. Retain the scheduler entry, partial Phase 1 status, risk priorities and untouched later phases. Use wording such as "selected cancellation/replacement failure-form and diagnostic boundary verified locally" rather than "R6 complete". This ledger delta has not been applied; scoped execution evidence is recorded above.

## References

- [Research](research.md), especially existing-coverage comparison and bounded negative finding.
- `context/foundation/test-plan.md:39,50,56–66`; `context/archive/2026-12-06-cancel-and-replace-approved-invoice/plan.md:46`.
- `src/pages/api/invoices/[id]/replace.ts`; `src/pages/invoices/[id]/replace.astro`; `src/lib/invoices/http.ts:334–373`; `src/lib/invoices/repository.ts:176–201`.
- `tests/invoices/http.test.ts`; `tsconfig.contract-tests.json`; `package.json`; installed SDK interfaces cited in research.

## Progress

### Phase 1: Existing runner and hermetic observation setup

#### Automated

- [x] 1.1 Existing HTTP baseline and test-local setup compile and pass with no external requests or dependency changes. — 3f40124
- [x] 1.2 Observer sensitivity and restoration after successful and failing fixture callbacks pass. — 3f40124

### Phase 2: Real failure composition and permitted success control

#### Automated

- [x] 2.1 Both real-composition failure cases prove visible 503 failure, private diagnostics and one fake RPC attempt. — c53a26e
- [x] 2.2 The successful control proves the permitted command/authentication boundary and safe successor redirect. — c53a26e

### Phase 3: Failure sensitivity, focused gates and scoped recipe

#### Automated

- [x] 3.1 Raw-error logging and false-success experiments each fail their intended assertion, then exact restored source compiles and passes. — dedde1f
- [x] 3.2 Focused HTTP/invoice/contract regressions, Astro types, lint and build pass with actual results recorded and no production diff. — dedde1f
- [x] 3.3 Change-local recipe records the measured protection, restoration and limits; any ledger delta remains proposed until separately authorized. — dedde1f
