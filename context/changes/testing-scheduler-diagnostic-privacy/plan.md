# Invoice scheduler diagnostic privacy implementation plan

## Overview

Protect one selected R6 scenario: a failed scheduled invoice run exposes private details in application diagnostics or the rejection visible to its caller. Add real behavior tests around the existing sanitizing wrapper; no vulnerability has been demonstrated. Research is complete and accepted. This plan stops before implementation for the orchestrator check requested by the user.

## Current State Analysis

Local main and this worktree started at `5da5844db9ca1cc057a361f1a5f2fa133cf258ea`. Work proceeds on `orchestrator/scheduler-privacy/testing-scheduler-diagnostic-privacy`. Research was copied byte-for-byte from worker 10devs-2; its original researcher, revision, branch and source references remain authoritative. Only change lifecycle metadata advances here.

`src/worker.ts:13–20` forwards the real wrapper promise to the scheduled caller. `src/lib/invoices/scheduler.ts:29–73` validates configuration, calls fetch, validates a count, emits aggregate success information, and sanitizes failures. Existing `tests/invoices/scheduler.test.ts` exercises helpers rather than wrapper diagnostics. The compiler includes that file and the existing invoice script runs it, including in CI. The full invoice script also includes persistence work and must not run here.

The independent oracle is `D:/Project/10Devs/context/foundation/test-plan.md` R6 (§2/§3), corroborated by the first-invoice aggregate-log contract and recurring-invoice visible sanitized-failure contract cited in research §2. Production literals are not the source of the privacy rule.

## Desired End State

Real wrapper-plus-generator tests prove that failure remains visible without leaking synthetic private data through any captured console arguments or caller-visible rejection. A positive control proves aggregate success observability and legitimate credential delivery to the trusted fake RPC headers. Deliberate regressions are detected, exact production bytes restored, and focused regression/static/build checks pass.

### Key Discoveries:

- `runInvoiceSchedule` resolves global fetch through `generateDueInvoices` at invocation time; no injection seam is needed.
- Plain `JSON.stringify(Error)` omits relevant private fields; inspect message, stack and recursive cause explicitly.
- No database, browser, Docker, real network or credentials are required. Dependencies are not installed in this worktree yet.
- The canonical main guide is uncommitted and remains external; do not copy, edit or stage it. No roadmap item matches this change. Lessons register and contract-surfaces registry are absent.

## What We're NOT Doing

No R5 provisioning/role tests or response/bundle smoke duplication; no broad discovery; no transaction/rollback or retained-state assertions; no hosted telemetry certification. No new framework, dependency, production seam, CI changes, publication, push, PR, merge, deployment or archive. No completion claim for the whole R5/R6 rollout Phase 1. Main toolkit, guide, archives and previous branches stay untouched. Production changes require a demonstrated defect and the smallest scoped fix; otherwise production remains byte-identical.

## Implementation Approach

Extend the existing scheduler test file so the existing CI route includes the protection without script changes. Invoke real `runInvoiceSchedule`, with real generator validation and Response parsing. Replace only global fetch and console output sinks using test-context mocks. Serialize cases that share globals, await every invocation, and restore every mock in `finally` with test-context cleanup as a backstop. Use no environment-file loading and no real fetch fallback.

Complexity is medium because error observation and isolation need care; all material decisions are settled by the accepted research and explicit task. The user waived routine approval pauses. The sole stop is the requested orchestrator check after saved plan/review.

## Critical Implementation Details

Capture `console.log`, `info`, `warn`, `error`, `debug`, `trace`, `dir`, `dirxml`, `table`, `assert`, `group` and `groupCollapsed` as no-op argument collectors while the scheduler runs. Retain raw arguments; inspect nested properties with cycle protection, and explicitly walk Error message, stack and cause (including non-enumerable own fields). Check raw object identities against environment/upstream error fixtures as well as recursive canary absence. Do not let capture helpers print raw objects or assertion actual/expected values containing synthetic diagnostics: report only scenario/sink and a boolean failure.

Use distinct unmistakably synthetic service-key, customer, message, stack and cause canaries and a fixed loopback URL/time. Put canaries in fixtures only, never actual credentials. Validate observer sensitivity directly in setup using nested/cyclic objects and non-enumerable Error fields, without emitting those fixtures through real console methods. Restoration must work when assertions throw. Do not use global mock restoration that could interfere with unrelated tests; scope restoration to this test context and check original function identities after each fixture scope.

## Phase 1: Infrastructure and safe observation setup

### Overview

Establish the existing Node/TypeScript runner and reliable, isolated diagnostic observation before business assertions.

### Changes Required:

**File**: `tests/invoices/scheduler.test.ts`

**Intent**: Add local fixture/capture support and setup checks, retaining existing tests. Provision dependencies from the existing lockfile with `npm ci` only if absent; do not change lockfile or add packages. Check Node compatibility with CI Node 22, run `npx tsc -p tsconfig.contract-tests.json`, then `node --test .test-build/tests/invoices/scheduler.test.js` as the baseline. Installation/setup failures must be reported before dependent work.

**Contract**: Every fake fetch intercepts all outbound calls. Capture is active before invocation and stays active until its promise settles. Cases are awaited sequentially with concurrency disabled; Node file isolation remains enabled. The observer sees message/stack/cause and nested/cyclic arguments; mocks restore after normal completion and an intentionally thrown fixture callback. The restoration exercise is helper validation, not a deliberately failed product test.

**Behavior asserted**: Diagnostics can be inspected without forwarding output and global bindings recover after either exit path.

**Regression caught**: Blind Error inspection, accidental real fetch, concurrent capture overlap, and persistent console/fetch replacement.

**Research source**: Research §2 Error inspection and §3 safe setup, existing compiler/test route.

**Boundary/error**: Non-enumerable Error fields, nested cause, cyclic arguments, setup callback throw.

**Anti-pattern avoided**: JSON serialization blindness, real secrets, framework migration and mocking the subject.

### Success Criteria:

#### Automated Verification:

- Existing scheduler baseline compiles and passes using the installed locked dependencies.
- Observer sensitivity and both restoration exit paths pass without real network or forwarded diagnostic output.

Manual verification: N/A; this is a hermetic test boundary with no UI or external infrastructure.

## Phase 2: Failure diagnostic privacy and visible rejection

### Overview

Exercise distinct dependency failures through the real wrapper and generator.

### Changes Required:

**File**: `tests/invoices/scheduler.test.ts`

**Intent**: Add a compact table of cases that challenge different failure boundaries, not repeated equivalent status codes.

**Contract**: Cases include (1) fetch rejects with a canary-bearing Error, explicit stack and nested Error cause; (2) HTTP 503 returns hostile body/status text containing customer/key canaries; (3) HTTP 200 returns malformed JSON containing a canary; (4) HTTP 200 returns invalid counts: negative, fractional, over-limit 101 and a string canary. Use actual Response parsing. All cases must reject, emit a recognizable failure diagnostic, emit no success diagnostic, exclude every canary from every captured sink and caller error message/stack/cause, and never expose the environment or raw upstream error object. Assert a single intercepted request for these cases. No exact native parser error text or stack line expectations. Generic marker assertions supplement the independently sourced privacy and visibility assertions.

**Behavior asserted**: Failed scheduled work stays visibly failed with sanitized diagnostic outputs.

**Regression caught**: Raw transport errors/causes, provider bodies, parser diagnostics or invalid data escaping; swallowed failures or false success.

**Research source**: Research §1 boundary map and §2 independent aggregate/sanitized failure oracle.

**Boundary/error**: Transport, HTTP non-success, parsing and schema/count rejection are distinct paths; response failure makes no claim about remote commit state.

**Anti-pattern avoided**: Happy-path-only coverage, status-only rejection tests, duplicate status permutations and production-derived expectations.

### Success Criteria:

#### Automated Verification:

- All transport, hostile response, malformed JSON and invalid-count cases pass the focused compiled scheduler suite with visible sanitized failure and no success output.

Manual verification: N/A; real provider behavior and hosted log delivery are outside this selected boundary.

## Phase 3: Configuration boundaries and aggregate success control

### Overview

Prove pre-request failures remain safe and the same observer permits legitimate aggregate output and trusted credentials.

### Changes Required:

**File**: `tests/invoices/scheduler.test.ts`

**Intent**: Add configuration failures and a positive control to distinguish privacy protection from disabling diagnostics or credential use.

**Contract**: Test missing URL, missing/blank service key, malformed URL with a canary, and disallowed URL containing synthetic userinfo. Each rejects safely, emits failure/no success, has zero fetch calls and passes all diagnostic exclusions. Use fixed `2026-11-10T23:00:00Z`, fake loopback target and Response.json(7) for success. Assert resolved completion, one RPC POST, aggregate billing date `2026-11-11` and count 7, no failure diagnostic and no canaries in any diagnostic output. Fake headers alone receive the exact synthetic key as apikey and Bearer authorization; it must not occur in URL, body or other headers. No customer fields may enter aggregate output. Aggregate metadata assertions permit safe additions without pinning incidental console formatting.

**Behavior asserted**: Invalid configuration fails before outbound work; valid work retains aggregate observability and trusted authentication.

**Regression caught**: Environment/config leak, unexpected request before validation, suppressed success diagnostics or overbroad credential removal.

**Research source**: Research §2 permitted audience and §3 synthetic loopback setup; canonical R6 permitted/prohibited audience requirement.

**Boundary/error**: Missing/blank and malformed/disallowed configuration; successful authorized fake request.

**Anti-pattern avoided**: Equating authorized credential use with leakage, absence-only false confidence and persistence claims without a database.

### Success Criteria:

#### Automated Verification:

- Configuration cases prove zero outbound calls and sanitized visible failure; aggregate success and header-only credential positive control pass.

Manual verification: N/A; no browser, live identity or database is involved.

## Phase 4: Deliberate-break verification and local closeout

### Overview

Demonstrate failure sensitivity, restore production exactly, then verify adjacent behavior and static/build compatibility.

### Changes Required:

**Files**: `src/lib/invoices/scheduler.ts` (temporary mutations only), `tests/invoices/scheduler.test.ts`, this change's `plan.md` and `change.md`.

**Intent**: Challenge both prohibited diagnostic audiences independently and record measured outcomes in Progress and local report notes. Add a scoped cookbook paragraph here rather than changing the protected canonical guide. Local focused conventional commits may include only this change's tests/docs after verification; no commit is needed at the planning stop.

**Contract**: First obtain green. Save production bytes and SHA-256 to system temp. Mutation A binds the caught error and logs it raw; compile and run the focused suite, require nonzero exit specifically from the diagnostic exclusion assertion. Restore exact bytes in `finally`, verify hash and green. Independently mutation B rethrows the original upstream error; require red specifically from caller-visible privacy assertions, then restore exact bytes/hash and green again. Capture mutated run output in system temp, summarize assertion IDs and exit codes only; never stream canary-bearing diagnostics. Neither mutations nor logs enter commits. If a mutant compiles incorrectly or fails for an unrelated reason it does not count: correct the experiment before recording success. On interrupted experiments restore before continuing or committing.

After restoration run `npx tsc -p tsconfig.contract-tests.json`, `node --test .test-build/tests/invoices/*.test.js tests/invoices/local-targets.test.mjs`, `npm run test:contracts:unit`, `npx astro sync`, `npx astro check`, `npm run lint`, and `npm run build`. These reuse existing gates: compiled invoice neighbors/contract consumers detect related regressions; type/lint/build cover test and application compatibility. Use only synthetic public build bindings if needed, restore process environment afterwards, and do not read retained environment files. Build runs locally, without preview or deployment. Do not invoke full invoice/contract persistence scripts or smoke commands. Report unrelated/environment blockers honestly rather than claiming green or expanding scope. Confirm `git diff -- src/` is empty, source hash matches, and main guide/toolkit hashes remain unchanged before local commit.

**Behavior asserted**: Both disclosure regressions are actually detected; restored code passes real tests and standard compatibility gates.

**Regression caught**: False-green privacy checks, unreverted mutation and test/runtime integration drift.

**Research source**: Research §3 deliberate-break requirement, §2 scope limits, canonical guide §5 quality gates.

**Boundary/error**: Separate raw-log and unsafe-rethrow mutations, experiment interruption, infrastructure/check failure.

**Anti-pattern avoided**: Coverage-only confidence, unrelated red counted as protection, retained-data execution and claiming entire rollout completion.

### Success Criteria:

#### Automated Verification:

- Raw-log and unsafe-rethrow mutations each produce the intended red assertion; exact source restoration and focused green are verified after each.
- Focused invoice/contract regressions, compiler, Astro types, lint and build pass; production and protected main bytes remain unchanged.
- Scoped cookbook and Progress record actual outcomes, and any local commit contains only selected R6 tests and accompanying change documentation.

Manual verification: N/A; human UI, database and hosted verification would add no signal for this hermetic diagnostic contract. Orchestrator plan inspection occurs before Phase 1, not as a claimed executed test.

## Execution Notes

Phase 1: locked dependency setup completed with npm ci --ignore-scripts (no lockfile edits); Node 24.22.0 / npm 11.19.1, versus CI Node 22. Compiler, focused lint and all 5 scheduler tests pass (4 existing, 1 observer/restoration). Setup has not contacted the fake RPC target. Dependency acquisition used the registry; the no-network contract applies to application test requests. The main-checkout 10x-tdd skill was read: existing production behavior is ineligible, so all phases use 10x-implement. Orchestrator plan check passed before any test edits. The supplied no-routine-pause authorization governs phase commits and serial execution.

Phase 2: 13/13 scheduler tests pass, including seven real-wrapper failure cases; compiler and focused eslint pass. Existing four helper tests remain intact. Deliberate production break experiments remain scheduled for Phase 4 before final completion.

Phase 3: 20/20 scheduler test nodes pass (including 7 dependency-failure and 5 zero-request configuration subtests, plus aggregate/header-only success). Compiler and focused eslint pass. The original helper assertions are preserved.

Phase 4: both deliberately broken versions compiled successfully and exited 1 for the intended privacy assertion. Raw-log output failed `console diagnostic privacy (error)`; unsafe rethrow failed `caller-visible diagnostic privacy`. Each experiment restored exact saved source bytes in finally, verified SHA-256 `A59E661315D5F0CD7E2BF8B97D642023457B53C0A12098BC3ACB4371E641C3EE`, then compiled and passed all 20 scheduler nodes. Mutation output stayed in system temp and was not streamed or committed.

Final gates: 59/59 focused invoice nodes (including scheduler and refusal guards), 20/20 contract unit tests, contract-test compiler, Astro sync/check, lint and build pass. Astro check: 94 files, 0 errors, 0 warnings, 7 existing deprecation hints. Lint: 0 errors, 6 existing source warnings. Build used synthetic public bindings and no service key. Initial sync exited successfully but warned that the default Wrangler log directory was unwritable; the explicit temp log-path sync then passed cleanly. No application request used real transport. The local-target tests invoke smoke entrypoints only to assert pre-request refusal; no actual smoke, database or provider transaction test ran.

Protected scope: production diff against local main is empty, the four existing helper test bodies are unchanged, main AGENTS/canonical-guide hashes match the planning snapshot, and all 32 archive files match main byte-for-byte. The canonical guide/toolkit were only read; their dirty main files remain outside this branch and index. No framework/dependency/config/source change was needed. Review is serial and local, without independent agent/provider approval. Only this selected scenario is complete; broad R6 and rollout Phase 1 are not certified.

## Scoped Local Recipe

Reuse Node and locked dependencies; run `npm ci --ignore-scripts` only when dependencies are absent. Compile with `npx tsc -p tsconfig.contract-tests.json`, then run `node --test .test-build/tests/invoices/scheduler.test.js`. The file already participates in the existing invoice CI script. Four original helper tests remain; new coverage comprises observer validation, seven failure subtests, five configuration subtests and the aggregate success control (20 total runner nodes, including two parent tests).

Use a fixed synthetic environment and fake fetch for the entire wrapper invocation. Capture the twelve named console sinks before invoking real wrapper/generator logic. Recursively inspect raw arguments and Error message/stack/cause, reject raw environment/upstream identities, and prove mock restoration on both callback outcomes. Never forward diagnostic arguments or let a fake fetch fall through to real transport. The only permitted key destination is fake RPC apikey/Authorization headers; zero requests are required for bad configuration.

For sensitivity verification, save exact production bytes/hash outside the repository. Independently log the caught raw error and rethrow it in separate temporary experiments. Require intended privacy assertion failures, restore bytes in finally, verify the hash, then require green after each. Keep detailed mutation output in temp. Broader local checks are the Phase 4 commands; exclude persistence suites and actual smokes. Use process-local `WRANGLER_LOG_PATH` under temp and `WRANGLER_SEND_METRICS=false` for Astro commands. Keep public build bindings synthetic; do not load retained environment files. This recipe does not update the canonical cookbook or parent rollout status.

## Testing Strategy

One hermetic application-boundary suite exercises real scheduler control flow and stubs only the external transport and diagnostic sinks. Common failure properties are shared; distinct boundary fixtures carry independent signal. Setup validates observer sensitivity and cleanup. Positive controls prove allowed behavior. Deliberate breaks validate both forbidden output surfaces. Existing focused tests remain intact. CI already selects the scheduler file; no pipeline edits are planned.

## Performance Considerations

No production performance change. Cases run sequentially with in-memory responses and no sleeps or actual timeout waits.

## Migration Notes

No schema, data or runtime migration. Rollback removes only the scoped tests/docs. Restore exact source bytes immediately after each temporary experiment. Canonical cookbook publication is deferred: retain a change-local recipe and external source citation without editing the main guide or marking its Phase 1 complete.

## References

- `research.md` copied unchanged from `C:/Users/Bucoglowaty/.ao/data/worktrees/10devs/10devs-2/context/changes/testing-scheduler-diagnostic-privacy/research.md`.
- `D:/Project/10Devs/context/foundation/test-plan.md` §2 R6, §3 Phase 1, §5–6; read-only external canonical guide.
- `context/changes/first-automatic-contract-invoice/plan.md:95`; `context/changes/recurring-invoice-catch-up/plan.md:47` as grounded in accepted research.
- `src/worker.ts:13–20`; `src/lib/invoices/scheduler.ts:29–73`; `tests/invoices/scheduler.test.ts`; `package.json`; `tsconfig.contract-tests.json`; `.github/workflows/ci.yml`.
- Planning and quick-review skills loaded from `D:/Project/10Devs/.agents/skills/10x-plan/` and `10x-plan-review/`; their references were read. Explicit user plan-only stop and no-subagent scope override routine skill interview/delegation prompts.

## Progress

### Phase 1: Infrastructure and safe observation setup

#### Automated

- [x] 1.1 Existing scheduler baseline compiles and passes using the installed locked dependencies. — 8db7d6f
- [x] 1.2 Observer sensitivity and both restoration exit paths pass without real network or forwarded diagnostic output. — 8db7d6f

### Phase 2: Failure diagnostic privacy and visible rejection

#### Automated

- [x] 2.1 All transport, hostile response, malformed JSON and invalid-count cases pass the focused compiled scheduler suite with visible sanitized failure and no success output. — d88a0c4

### Phase 3: Configuration boundaries and aggregate success control

#### Automated

- [x] 3.1 Configuration cases prove zero outbound calls and sanitized visible failure; aggregate success and header-only credential positive control pass. — 98dcfcb

### Phase 4: Deliberate-break verification and local closeout

#### Automated

- [x] 4.1 Raw-log and unsafe-rethrow mutations each produce the intended red assertion; exact source restoration and focused green are verified after each. — d0e4774
- [x] 4.2 Focused invoice/contract regressions, compiler, Astro types, lint and build pass; production and protected main bytes remain unchanged. — d0e4774
- [x] 4.3 Scoped cookbook and Progress record actual outcomes, and any local commit contains only selected R6 tests and accompanying change documentation. — d0e4774
