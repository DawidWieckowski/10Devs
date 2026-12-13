# Test Plan

> Phased test rollout for this project. Strategy is frozen at the top
> (§1–§5); cookbook patterns at the bottom (§6) fill in as phases ship.
> Read before writing any new test.
>
> Refresh: re-run `/10x-test-plan --refresh` when stale (see §8).
>
> Last updated: 2026-12-13

Canonical guide: `context/foundation/test-plan.md`. The selected R6 scheduler and replacement-failure diagnostic scenarios have been researched, implemented and locally integrated under the authorized changes linked in §3. Phase 1 is complete for the grounded R5/R6 exit criteria recorded below; later rollout phases remain open. Source keys appear in §8.

## 1. Strategy

1. **Cost × signal.** Reuse adequate persistence tests before adding layers.
2. **User concerns are first-class evidence.** History/uniqueness: Q1/Q3/Q4. Q2 skipped once.

3. **Risks are scenarios, not code locations.** This plan documents *what
   could fail* and *why we believe it's likely* — drawn from documents,
   interview, and codebase *signal* (churn, structure, test base). It does
   NOT claim to know which line owns the failure. That knowledge is
   produced by `/10x-research` during each rollout phase. If the plan and
   research disagree about where the failure lives, research is the
   ground truth.

Churn: accepted scopes/limits in §8.

## 2. Risk Map

High/Medium ratings provisional; no confirmed incidents/vulnerabilities. Employee CRM access intentionally shared.

| # | Risk (failure scenario) | Impact | Likelihood | Source (evidence — not anchor) |
|---|---|---|---|---|
| 1 | Replacement after amendment changes history or copies current contract instead of approved snapshot. | High | Medium | Q1/Q3/Q4; PRD FR-003/008; S07 plan |
| 2 | Concurrent submissions create multiple successors. | High | Medium | Q1/Q4; PRD duplicate guardrail; S07 plan |
| 3 | Lost committed response then retry duplicates successor or changes attribution. | High | Medium | Q1/Q4; PRD FR-008; S07 plan |
| 4 | Transaction failure cancels original without replacement. | High | Medium | Q3; PRD FR-008; S07 plan |
| 5 | Unauthorized account creation or crafted input bypasses server rules and changes protected invoice history. | High | Medium | Misuse interview; PRD access/provisioning; S01/S07/S08 plans |
| 6 | Secrets, credentials or customer PII reach unintended audiences through errors/logs/client assets. | High | Medium | Misuse interview; S08 server-secret/S07 safe-error contracts |

### Risk Response Guidance

| Risk | What would prove protection | Must challenge | Context `/10x-research` must ground | Likely cheapest layer | Anti-pattern to avoid |
|---|---|---|---|---|---|
| #1 | Independent exact snapshots survive; approved/current fields differ. | Amount-only equality | Snapshot authority; amendment boundary | Persistence integration | Production-derived oracle |
| #2 | Truly simultaneous requests persist one successor. | Sequential double-click equivalence | Transaction/identity/uniqueness | Concurrency integration | Arbitrary sleeps |
| #3 | Controlled POST-COMMIT response loss/retry preserves successor/attribution. | Status-only success | Commit/response/error/retry boundaries | HTTP + persistence | Mocking transactions |
| #4 | Injected in-transaction failure preserves original/history; no successor. | Validation proves rollback | Transaction/rollback injection seam | Persistence integration | Validation-only rollback |
| #5 | Employees cannot provision; anonymous/forged/invalid requests cause no unauthorized account/invoice-state changes. | Hidden controls/client validation | Trusted authority; shared access; server validation; protected snapshot/revision fields | HTTP + persistence | Client-only/status-only assertions |
| #6 | Synthetic canaries reach permitted, not prohibited audiences, including failures. | Authorized display equals leakage | Sensitive fields/audiences; output/log boundaries; existing exposure tests | Response/bundle/log checks | Real secrets/customer data |

## 3. Phased Rollout

| # | Phase name | Goal (one line) | Risks covered | Test types | Status | Change folder |
|---|---|---|---|---|---|---|
| 1 | Protect trust boundaries and sensitive outputs | Prove access/input/output protections | #5, #6 | HTTP/persistence + output checks | complete; locally verified R5/R6 exit criteria | [testing-scheduler-diagnostic-privacy](../changes/testing-scheduler-diagnostic-privacy/change.md); [testing-replacement-failure-privacy](../changes/testing-replacement-failure-privacy/change.md); [testing-phase-one-coverage-reconciliation](../changes/testing-phase-one-coverage-reconciliation/change.md) |
| 2 | Preserve history through amendment and replacement | Prove snapshots/rollback; reuse adequate tests | #1, #4 | persistence integration | complete; locally verified named R1/R4 exit criteria | [testing-approved-history-atomic-rollback](../changes/testing-approved-history-atomic-rollback/change.md) |
| 3 | Prove one replacement under overlap and response loss | Prove uniqueness/retry | #2, #3 | concurrency + HTTP integration | not started | — |
| 4 | Enforce verified protections in CI | Require owned disposable targets/deliberate-break detection | #1–#6 | integration + gates | not started | — |

### Selected scenario ledger — 2026-12-13

- **Scope:** R6 scheduled invoice failure diagnostics only. [Accepted research](../changes/testing-scheduler-diagnostic-privacy/research.md), [plan and executed evidence](../changes/testing-scheduler-diagnostic-privacy/plan.md), and [test cases](../../tests/invoices/scheduler.test.ts). No vulnerability was demonstrated; the existing production wrapper already sanitized failures.
- **Verified behaviors:** The real wrapper and generator reject visibly without synthetic private message/stack/cause, customer or credential values escaping through captured console arguments or caller-visible errors. Seven transport/HTTP/JSON/count failure subtests exercise distinct boundaries. Five invalid/missing configuration subtests prove zero outbound attempts. A successful control preserves aggregate billing date/count and delivers the synthetic key only to trusted fake RPC authentication headers. Observer sensitivity and restoration after both callback outcomes are checked.
- **Local integration evidence:** Main fast-forwarded from `5da5844` to `c0eb4c4`, retaining worker commits `8db7d6f`, `d88a0c4`, `98dcfcb`, `d0e4774` and `c0eb4c4`. Integrated scheduler 20/20 nodes, focused invoice 59/59 nodes and contract unit 20/20 tests passed, with compiler, Astro sync/check, lint and build. Existing source warnings/hints remain. Separate raw-log and unsafe-rethrow experiments previously compiled and failed the intended console/caller privacy assertions, then restored exact production bytes/hash and returned to green; production parity was checked again after integration.
- **Limits:** Hermetic application diagnostics only; no real outbound test requests, DB/transaction proof, browser/e2e, hosted telemetry verification or remote CI. Local checks used Node 24.22.0; Node 22 was not readily available and was not installed. Review was serial/local and provides no independent approval. This verifies neither all R6 audiences nor the complete R5/R6 Phase 1. Later rollout phases and risk priorities are unchanged.

#### Cancellation/replacement failure diagnostics — 2026-12-13

- **Scope:** Selected R6 failure-form and diagnostic boundary only. [Accepted research](../changes/testing-replacement-failure-privacy/research.md), [plan, recipe and executed evidence](../changes/testing-replacement-failure-privacy/plan.md), and [HTTP test cases](../../tests/invoices/http.test.ts). No vulnerability was demonstrated; production already sanitized the inspected path.
- **Verified behaviors:** A valid confirmation traverses the real HTTP helper, repository and installed SDK with per-client fake fetch. Hostile HTTP provider diagnostics and transport Error/stack/cause canaries yield safe generic 503/reload forms without private returned-state, caller-error or captured-console output. Each case makes one intercepted RPC POST and no default-fetch attempt. A success control proves exact invoice-ID/revision command fields, permitted synthetic bearer headers and safe private/no-store 303 successor navigation. Observer setup verifies sensitivity and restoration after successful and failing assertion callbacks.
- **Local integration evidence:** Main fast-forwarded from `c4e1e01` to `81f07ae`, retaining `3f40124`, `c53a26e`, `dedde1f` and `81f07ae`. Integrated HTTP 19/19, focused invoice 64/64 and contract unit 20/20 nodes/tests passed, with compiler, Astro sync/check, lint and build. Existing warnings/hints remain. Original separate raw-log and false-success mutants compiled and failed their intended new assertions; both exact production source hashes restored in `finally` and HTTP 19/19 returned green after each. Those experiments were not repeated during byte-identical integration. Review was serial/local, without independent approval.
- **Limits:** No final Astro-rendered error-page/header, real-authentication, DB/history/rollback, hosted telemetry or remote-CI proof follows from this hermetic composition test. Application test transport remained fake; no DB/browser/Docker flow ran. Node 24.22.0 was available; Node 22 was not readily available and was not installed. This selected scenario does not close broad R6 or all R5/R6 Phase 1; later phases and risk priorities remain unchanged.

### Phase 1 closure reconciliation — 2026-12-13

Phase 1 is complete against the explicit application obligations below, after fresh local integrated verification. This decision uses substantive existing assertions plus one distinct sign-in URL protection; it is not inferred from completion of the two prior child changes. [Research and source anchors](../changes/testing-phase-one-coverage-reconciliation/research.md), [plan, actual evidence and recipe](../changes/testing-phase-one-coverage-reconciliation/plan.md), and [real built-route test](../../tests/auth/signin.test.mjs).

| Exit criterion / audience | Concrete proof and fresh result | Boundary and limit |
|---|---|---|
| Trusted provisioning authority; no employee/anonymous/crafted-role account creation | Employee unit 7/7 checks trusted app metadata and zero privileged calls on denial. S08 built smoke 6/6 checks real metadata spoof/read-back, revocation, same-origin and missing-secret denial, closed signup. | Real Auth Admin/cookie middleware on owned disposable local stack; no hosted-policy claim. |
| Strict provisioning input; existing credentials/role preserved | Existing S08 assertions reject missing/duplicate/unknown/role-injected fields, retain fixed employee role and verify original password still works while changed password fails; existing administrator role remains unchanged. | No client-only or status-only inference; no real email delivery. |
| Anonymous/forged/direct commands cannot change protected stored contract/invoice fields | Selected contract persistence 5/5 and invoice persistence 6/6 assert denied direct writes/anonymous access, invalid forged RPC fields and exact stored-row equality, including approved attribution/revision state. | Current migrations on new empty disposable volume; later amendment/history/rollback/concurrency proof remains in Phases 2/3. |
| Private CRM boundary; intentional shared employee access | Contract unit 20/20 includes protected-root/descendant, anonymous no-callback and private/no-store assertions. S08 verifies administrator-created CRM data remains readable by ordinary employees with private/no-store responses. | Shared access is permitted; no invented ownership restriction. |
| Credential and private draft output audiences | S08 searches supplied fixture passwords/service key in inspected bodies/headers and recursively in built client assets. Existing draft tests within contract unit 20/20 verify other-user denial, switching/signout clear and unrelated storage preservation. | No universal PII/telemetry or browser-lifecycle certification. |
| Invoice failure diagnostics | Focused invoice 64/64 includes scheduler 20/20 and replacement HTTP 19/19, retaining their original independent raw-log/rethrow/false-success mutation evidence and exact unchanged production/test bytes. | Their scoped audience/transport limits remain in the historical entries above. |
| Sign-in provider diagnostics must not enter anonymous browser URLs/errors | New real built Astro handler/middleware/SDK test passes 5/5 nodes (four leaves). Hostile Auth message canaries stay out of Location, response/page and captured runtime logs; failure remains visible without session. Success proves exact trusted Auth credentials/public key and permitted session cookies; absent configuration makes zero requests. | Synthetic loopback fake Auth, no real provider incident claimed. Original source demonstrated disclosure under this fixture; minimal fixed public message closes that boundary. |

**Sensitivity and verification:** Raw-message forwarding and false-success mutants each compiled/built successfully, failed the intended new assertion, restored exact fixed source bytes in `finally`, and returned auth 5/5 green separately. Fixed route SHA256: `3EBC598BC837B347158183FF5E848417C2BC8AFD298A893C362EB9B85D5E26E9`. Integrated compiler, Astro sync/check, lint and build passed; Astro reported 95 files, zero errors/warnings and seven existing hints; lint retained six existing warnings. No production mutant remains; the only production change is the safe sign-in message.

**Closure limits:** Local Node 24.22.0, not CI Node 22; a cached Linux Node 22 image does not supply the host runtime for Windows-native dependencies. Review was full serial author review, without independent approval. No remote CI, hosted telemetry, browser/e2e, new ownership/rate-limit contract or provider-internals certification. Phase 1 covers the named grounded R5/R6 obligations and inspected audiences, not every hypothetical disclosure. Phases 2, 3 and 4 and risk priorities remain unchanged. No publication or archive.

### Phase 2 closure — approved history and atomic replacement rollback (2026-12-13)

Phase 2 is complete against the named R1/R4 obligations below, after authorized local integration and fresh integrated verification. [Domain research and reused coverage](../changes/testing-approved-history-atomic-rollback/research.md), [10/10 executed plan criteria](../changes/testing-approved-history-atomic-rollback/plan.md), [setup, mutation digests and exact restoration evidence](../changes/testing-approved-history-atomic-rollback/execution.md), and [full serial implementation review](../changes/testing-approved-history-atomic-rollback/reviews/impl-review.md).

- **Approved history (R1):** The existing `cancellation atomically copies the reviewed approved snapshot and preserves history across retries` case now uses real creation C → manually edited/approved A → amended current B. Eleven independent literal business expectations prove approved A survives amendment and is copied into exactly one linked unapproved successor. Original approval actor/time, current B, complete typed history and siblings remain exact; cancellation attribution uses a second employee. Deliberate regeneration still copies B under its separate contract.
- **Atomic rollback (R4):** The existing `failed successor insertion rolls cancellation back and preserves the approved snapshot` case requires a UUID-gated positive witness after the earlier cancellation update, then handled insertion failure, complete saved contract/history/invoice state equality and no successor before cleanup. Negative-revision rejection does not advance the witness. Sequence semantics, unrelated-target passage and observer sensitivity were established on owned disposable data; exact fault objects and accounts are removed with asserted zero residue.
- **Integration and gates:** Main fast-forwarded from `ad4b7f8` to `e5d0940`, retaining `cee5098`, `3615f65`, `cca9c33` and `e5d0940` without production/toolkit changes. Fresh integrated invoices 94/94, contracts 35/35, built replacement smoke 7/7 and clean focused cases 2/2 passed, with compiler, Astro check, lint and build. Existing seven Astro hints and six lint warnings remain. Source/test parity preserves the original valid current-B-copy and partial-cancellation SQL mutation proofs: each applied successfully, failed its intended assertion, restored exact definition/hash/owner/ACL/config and unchanged migration bytes in `finally`, then returned green. Byte-identical integration did not repeat the mutants.
- **Closure limits:** Only these named R1/R4 obligations are closed, not every history/transaction failure. Existing approval, regeneration, amendment/scheduler, first-invoice rollback, retry and UI coverage is reused with its original limits. No new browser, concurrency or lost-response test was added; Phase 3 and Phase 4 stay not started. Local Node 24.22.0, no remote CI/hosted proof. Review is serial author review, not independent/native/provider approval. Only fresh labelled local infrastructure was written; no retained reset, hosted write, real email, publication or archive. All owned fixtures/probes/services were removed after verification.

## 4. Stack

Meaningful suite; inventory/versions in §8. Adequacy unresearched.

| Layer | Tool | Version | Notes |
|---|---|---|---|
| Existing suite/runtime | Node/TypeScript; Astro/React/Supabase/Workers | §8 | Reuse |

**Stack grounding tools (current session):**
- Docs: Context7, official sources (§8); checked: 2026-12-12.
- Search: web; no Exa; unused; checked: 2026-12-12.
- Browser: session panel; no Playwright MCP; unused; checked: 2026-12-12.
- Provider: GitHub CLI/Linear; unused; checked: 2026-12-12.

## 5. Quality Gates

| Gate | Where | Required? | Catches |
|---|---|---|---|
| Lint/types/build | local + CI | existing | Static/build drift |
| Invoice/contract persistence + built smokes | disposable local + CI | existing | Saved-state regressions |
| R1–R6 protections/deliberate break | owned disposable CI | required after §3 Phase 4 | False-green assertions/isolation failures |

## 6. Cookbook Patterns

### 6.1 Trust boundaries and sensitive outputs

Phase 1 completed using the explicit exit map in §3. Reuse trusted-role/zero-call units, owned-disposable real Auth and persisted-row equality checks, fixture response/asset scans, draft isolation and hermetic diagnostic tests. Keep shared CRM access permitted. Use synthetic canaries and distinguish trusted Auth/session audiences from public errors/URLs/logs.

**Verified scheduler diagnostic recipe (selected R6 only):** Reuse the locked Node/TypeScript runner. Run `npx tsc -p tsconfig.contract-tests.json`, then `node --test .test-build/tests/invoices/scheduler.test.js`. Invoke the real wrapper/generator with a fake fetch that has no outbound fallback, capture console arguments, and inspect Error message/stack/cause explicitly rather than serializing Errors with JSON. Use synthetic canaries, sequential awaited cases, test-context mocks and unconditional restoration with identity checks. Prove allowed authentication headers and safe aggregates as positive controls. Before temporary disclosure experiments, save exact source bytes/hash; require the intended privacy assertion failure, restore in `finally`, then require green. Keep mutation diagnostics in system temp. See the [scoped local recipe and restoration evidence](../changes/testing-scheduler-diagnostic-privacy/plan.md#scoped-local-recipe). The remaining grounded Phase 1 boundaries are reconciled in §3.

**Verified cancellation/replacement failure recipe (selected R6 only):** Compile with `npx tsc -p tsconfig.contract-tests.json`, then run `node --test .test-build/tests/invoices/http.test.js`. Keep real HTTP helper, repository and SDK behavior; use per-client fake fetch and a fixed synthetic access-token hook with session persistence/refresh disabled. Capture console arguments without forwarding, inspect Error message/stack/cause and nested/cyclic values, block default network, serialize cases and restore globals in `finally` with identity checks. Test hostile HTTP and transport failures plus the allowed successful command/redirect. Independently break raw-error logging and false-success handling only after saving exact source bytes/hash; require intended assertion failures, unconditional byte restoration and green after each. Keep diagnostics in temp. See the [scoped local recipe](../changes/testing-replacement-failure-privacy/plan.md#scoped-local-recipe). The remaining grounded Phase 1 boundaries are reconciled in §3.

### 6.2 Exact historical-snapshot preservation and atomic rollback

Phase 2 completed for the named R1/R4 obligations in §3. Extend the existing two persistence cases, author approved A and amended current B before writes, and observe complete ordered contract/history/invoice state with UTC and exact numeric text. Gate a uniquely named insertion fault to the fixture UUID; require visible earlier cancellation and a rollback-surviving sequence witness before raising handled `check_violation`. A prevalidation control must leave the witness untouched. Compare full business state and no-successor before teardown, remove exact fault objects in `finally`, and assert catalog/data cleanup. Require valid meaningful SQL mutants to fail intended assertions, unconditional exact definition/metadata restoration and fresh green reruns. See the [owned setup, explicit environment/config bindings, commands, runtime corrections and verified evidence](../changes/testing-approved-history-atomic-rollback/execution.md). Loopback alone is not ownership; never reset retained data.

### 6.3 Simultaneous replacement and committed-response-loss retry

TBD — see §3 Phase 3. Ground true overlap and controlled POST-COMMIT response loss; preserve successor identity and attribution. Sequential requests, status-only checks and arbitrary sleeps are not substitutes.

### 6.4 Verified CI enforcement

TBD — see §3 Phase 4. Reuse owned disposable targets, map six risk protections to actual gates, and document deliberate-break detection. This draft configures nothing.

## 7. What We Deliberately Don't Test

Agreed in interview Q5:
- **Cosmetic UI snapshots** — outside this history/uniqueness rollout; reconsider if visual defects affect critical actions.
- **Generated types** — no generated-text tests; reconsider if generator correctness becomes a demonstrated risk. Existing typechecks remain required.
- **External provider internals** — test application-visible contracts/failure boundaries instead; reconsider if requirements change. Application authorization remains in scope.

## 8. Freshness Ledger

- Strategy (§1–§5) last reviewed: 2026-12-12.
- Stack versions last verified: 2026-12-12.
- AI-native tool references last verified: 2026-12-12; no AI-native layer proposed.
- Refresh when a new top-three risk appears, tool references exceed three months, the stack changes, or §7 no longer reflects team decisions.

Evidence keys (repository documents read from `D:/Project/10Devs`):
- **PRD:** `context/foundation/prd.md`, success guardrails, FR-001/003/008/011, Business Logic and Access Control. No credential-bearing source content reproduced.
- **S07 plan:** `context/archive/2026-12-06-cancel-and-replace-approved-invoice/plan.md`: approved-snapshot replacement decision, atomicity/history and duplicate boundaries.
- **S01 plan:** `context/archive/2026-10-29-save-insurance-contract/plan.md`: shared authenticated data, server input validation and persisted constraints.
- **S08 plan:** `context/archive/2026-12-07-administrator-provisions-employees/plan.md`: trusted provisioning authority, closed public signup and server-secret/output protection.
- **Amendment evidence:** `context/changes/amend-contract-future-invoices/plan.md`; roadmap S-04: existing invoice records remain unchanged.
- **Q1/Q3/Q4:** concerns are history changes, duplicate retries, low confidence in amendments/replacements, and concurrency/timeout retries after amendment. Q2 skipped once; no incident invented. Q5 supplies exclusions. The explicit misuse interview raised unauthorized provisioning/crafted input and unintended secret/PII exposure; the human accepted this revised six-risk, four-phase brief. Shared employee records are permitted, not per-user ownership violations.
- **Inventory:** `package.json`, `package-lock.json`, `tsconfig.contract-tests.json`, `.github/workflows/ci.yml`, `AGENTS.md`, `context/foundation/tech-stack.md` and completed roadmap. Older automatic-deployment prose is not proof of a deploy gate; the actual workflow has checks/smokes and no deploy step.
- **Churn:** accepted scopes, 2026-11-12T14:03:40Z–2026-12-12T14:03:40Z; non-shallow HEAD history, unique non-merge commit touches, 15 commits meets the five-commit minimum. No source-call-graph audit or broad test run performed.

- **Churn detail:** accepted `src/` and `supabase/migrations/`; exclude tests, fixtures, docs, archives and generated output. Fifteen qualifying commits/43 files; contracts 7, API pages 6, invoices 6, migrations 5, types 5 unique commit touches. Declaration churn is coordination signal, not evidence of defects/severity.
- **Locked stack/test profile:** Astro 7.3.2, React 19.3.0, Supabase JS 2.116.0, Wrangler 4.151.1; CI Node 22, TypeScript 6.0.3. Meaningful suite: fifteen test files, contracts 7/invoices 6/employees 2; Node --test + tsc, persistence and built smokes. Context7 checked official [Astro testing](https://github.com/withastro/docs/blob/main/src/content/docs/en/guides/testing.mdx) and [Workers harness](https://developers.cloudflare.com/workers/testing/test-harness/get-started/) guidance on 2026-12-12. No framework migration proposed.

**Open question — resource limits (unscored):** identify exposed application operations requiring bounds, thresholds and rejection behavior. Idempotency does not establish bounded cost. No rate limits, public app magic-link endpoint or provider-internals tests are assumed; toolkit authentication is not application-surface evidence.

Challenger result: six observable failure scenarios retain independent behavior oracles and explicit abuse/output cases without claiming confirmed vulnerabilities. History immutability and exactly-one replacement remain core priorities; ratings remain provisional. Research must ground actual transaction, identity, uniqueness, commit/error, authority, server validation and sensitive-output boundaries before planning. No new framework, browser/AI layer or application behavior is proposed. The guide is stored at `context/foundation/test-plan.md`. The selected scheduler and replacement-failure diagnostic changes are linked in §3; their local integration does not close the broader rollout. The earlier proposed slug testing-trust-boundaries was not opened.

## Browser scenario ledger — approved M3L4 addendum (2026-12-13)

The human separately approved these two browser-specific UI faces. They supplement the existing cheapest-layer proofs; R1–R6 ratings, Phase 1 closure and Phases 2–4 remain unchanged. No CI enforcement is added.

| Scenario | Browser-required oracle | Protection and evidence |
|---|---|---|
| copy-draft-ui | Hydrated visible fields recover edited values after a real reload; ordinary creation, another source and another user in the same tab retain their own visible values. | `tests/e2e/seed.spec.ts`: real UI navigation and account switching, exact customer/address/amount/date recovery and scope isolation. A successful-build production recovery mutant failed the intended value assertion, then exact source bytes/hash were restored and the spec returned green. |
| replacement-ui | Actual review and Back controls, confirmation navigation, working predecessor/successor links and read-only cancelled history after reload. | `tests/e2e/replacement-ui.spec.ts`: real UI approval/review/confirmation and both history links, editable successor and absent cancelled edit controls. A successful-build wrong-history-link mutant failed the intended URL assertion, then exact source bytes/hash were restored and the spec returned green. |

Both scenarios use real local auth, routing, API and database boundaries with unique session-owned disposable fixtures and asserted cleanup. They do not duplicate snapshot equality, rollback, concurrency, retry, authorization or privacy proofs. Setup and commands are recorded in [test-stack.md](test-stack.md); scope, observed browser PLAN, four seed patterns, five named anti-patterns and review fixes are in [the exercise record](../changes/m3l4-browser-exercise/plan.md). Review was serial and local, without independent/native/provider approval. Final integrated run results are recorded in the consolidated session evidence report.