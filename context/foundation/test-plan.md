# Test Plan

> Phased test rollout for this project. Strategy is frozen at the top
> (§1–§5); cookbook patterns at the bottom (§6) fill in as phases ship.
> Read before writing any new test.
>
> Refresh: re-run `/10x-test-plan --refresh` when stale (see §8).
>
> Last updated: 2026-12-13

Canonical guide: `context/foundation/test-plan.md`. The selected R6 scheduler and replacement-failure diagnostic scenarios have been researched, implemented and locally integrated under the authorized changes linked in §3. The broader Phase 1 remains incomplete. Source keys appear in §8.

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
| 1 | Protect trust boundaries and sensitive outputs | Prove access/input/output protections | #5, #6 | HTTP/persistence + output checks | in progress; selected R6 scenarios verified | [testing-scheduler-diagnostic-privacy](../changes/testing-scheduler-diagnostic-privacy/change.md); [testing-replacement-failure-privacy](../changes/testing-replacement-failure-privacy/change.md) |
| 2 | Preserve history through amendment and replacement | Prove snapshots/rollback; reuse adequate tests | #1, #4 | persistence integration | not started | — |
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

TBD — see §3 Phase 1. Ground trusted authority and intentional shared CRM access. Prove ordinary employees cannot provision and anonymous/forged/invalid requests cause no unauthorized persisted changes. Use synthetic canaries for allowed/forbidden audiences in responses, client assets and logs, including failures; never real secrets/customer data. Research existing adequate tests first.

**Verified scheduler diagnostic recipe (selected R6 only):** Reuse the locked Node/TypeScript runner. Run `npx tsc -p tsconfig.contract-tests.json`, then `node --test .test-build/tests/invoices/scheduler.test.js`. Invoke the real wrapper/generator with a fake fetch that has no outbound fallback, capture console arguments, and inspect Error message/stack/cause explicitly rather than serializing Errors with JSON. Use synthetic canaries, sequential awaited cases, test-context mocks and unconditional restoration with identity checks. Prove allowed authentication headers and safe aggregates as positive controls. Before temporary disclosure experiments, save exact source bytes/hash; require the intended privacy assertion failure, restore in `finally`, then require green. Keep mutation diagnostics in system temp. See the [scoped local recipe and restoration evidence](../changes/testing-scheduler-diagnostic-privacy/plan.md#scoped-local-recipe). Other trust-boundary and sensitive-output coverage in this section remains pending.

**Verified cancellation/replacement failure recipe (selected R6 only):** Compile with `npx tsc -p tsconfig.contract-tests.json`, then run `node --test .test-build/tests/invoices/http.test.js`. Keep real HTTP helper, repository and SDK behavior; use per-client fake fetch and a fixed synthetic access-token hook with session persistence/refresh disabled. Capture console arguments without forwarding, inspect Error message/stack/cause and nested/cyclic values, block default network, serialize cases and restore globals in `finally` with identity checks. Test hostile HTTP and transport failures plus the allowed successful command/redirect. Independently break raw-error logging and false-success handling only after saving exact source bytes/hash; require intended assertion failures, unconditional byte restoration and green after each. Keep diagnostics in temp. See the [scoped local recipe](../changes/testing-replacement-failure-privacy/plan.md#scoped-local-recipe). Other trust-boundary and sensitive-output coverage remains pending.

### 6.2 Exact historical-snapshot preservation and atomic rollback

TBD — see §3 Phase 2. Independently source exact approved snapshots with deliberately different current contract fields. Ground an in-transaction failure seam and persisted no-change proof without mocking transactions. Document fixtures/run commands after research selects adequate existing tests.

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
