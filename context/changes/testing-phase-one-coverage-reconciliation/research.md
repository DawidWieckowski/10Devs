---
date: 2026-12-13T02:54:56.9896507+01:00
researcher: Codex worker 10devs-3
git_commit: d255e669cb99c037af7adb5ca6ea80b846f41b36
branch: orchestrator/scheduler-privacy/phase-one-reconciliation-research
repository: 10Devs
topic: "Bounded remaining Phase 1 coverage comparison and test-selection readiness"
tags: [research, testing, phase-1, evidence-reconciliation]
status: complete
last_updated: 2026-12-13
last_updated_by: Codex worker 10devs-3
---

# Research: Remaining Phase 1 evidence and test-selection readiness

**Current disposition:** The authorized closure follow-up below supersedes the original planning-only recommendation. A supported built-route seam was established, synthetic private provider text was demonstrated in sign-in Location, and a minimal safe-message fix plus fresh Phase 1 evidence were implemented and verified. Earlier sections are retained as the original bounded comparison, not the current execution status. See the final follow-up section and plan execution evidence.

## Research Question

After the selected scheduler and replacement-failure privacy protections, identify one materially uncovered, high-value non-e2e Phase 1 R5/R6 scenario if evidence supports it. Otherwise recommend coverage reconciliation or focused research rather than inventing tests. Preserve history-immutability priorities and intentional shared employee access; do not expand into later history/concurrency phases or equivalent provider-error permutations.

## Summary

**No additional test-ready scenario is selected by this bounded comparison.** Recommend reconciling existing protection evidence and narrowly classifying the sign-in redirect observation below before opening another test change. This does not establish that Phase 1 is complete or that no other gap exists. The completed-scenario ledger explicitly remains partial (`context/foundation/test-plan.md`, §3).

The inspected remaining R5 boundaries already have substantive assertions: zero privileged calls on denied provisioning, trusted role versus editable metadata, real spoof/revocation checks, forged RPC fields with stored-row equality, and approved-record direct-write/no-change checks. Existing R6 checks cover fixture credentials in inspected bodies/headers/client assets and per-user draft isolation. These concrete assertions are stronger evidence than test filenames; their scope and limits are listed below.

A separate static observation remains open: sign-in forwards a provider message into a redirect URL (`src/pages/api/auth/signin.ts:13–16`), while its smoke checks the redirect prefix (`scripts/smoke.mjs:65–69,94–98`). This is **not certified safe**, but no private payload or runtime leak was demonstrated here. Selecting it as a new high-priority test would require a distinct audience/field hypothesis and a grounded real-handler non-e2e seam, rather than automatically repeating a synthetic provider-error case. The recommendation retains that narrow follow-up instead of dismissing the observation or claiming an exploit.

## Detailed Findings

### 1. Independent oracles and allowed audiences

- Canonical R5: employee provisioning must respect trusted authority; anonymous/forged/invalid commands must not cause unauthorized account/invoice changes (`context/foundation/test-plan.md`, §2 Risk Response Guidance).
- Canonical R6: synthetic private fields must reach their permitted audience but not prohibited error/log/client audiences, including failure paths (same section).
- S-08 requires server-controlled administrator metadata, strict provisioning fields and safe credentials; shared authenticated CRM access remains intentional (`context/archive/2026-12-07-administrator-provisions-employees/plan.md:28–32,79,151`). S-07 retains reviewed snapshots and safe failures (`context/archive/2026-12-06-cancel-and-replace-approved-invoice/plan.md:5–19,46`).

Those sources do not justify introducing per-employee ownership restrictions or moving Phase 2/3 snapshot/concurrency work into Phase 1. An employee viewing or acting on shared CRM records is a permitted audience under the inspected contracts.

### 2. Bounded assertion-to-path comparison

| Obligation / audience                                            | Real entry path                                                                                         | Actual inspected assertions                                                                                                                                                                                                                                                                                                                                                               | What this does not prove                                                                                                            |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Unauthorized provisioning / trusted role                         | `middleware.ts` getUser → `/api/employees` → submitEmployee → provisionEmployee → Auth Admin createUser | `tests/employees/http.test.ts:16–43` asserts 401/403 and zero privileged calls; `authorization.test.ts:5–17` separates app metadata from editable metadata; `scripts/smoke-employees.mjs:160–187,271–293` checks actual metadata spoofing, revocation and signup closure                                                                                                                  | The unit callback is not real Auth storage; do not relabel its zero-call result as a persisted account count                        |
| Crafted provisioning and credential mutation                     | Same route, exact email/password fields and fixed employee-role attributes                              | `http.test.ts:45–100` rejects duplicate/unknown fields and excludes password/provider text; S-08 smoke `:196–245` checks malformed/injected fields, created employee role, preserved original password and existing administrator role                                                                                                                                                    | Not a new assertion for every conceivable payload; no need repeat those equivalent cases                                            |
| Crafted contract/invoice commands alter protected history        | API helpers → authenticated repositories/RPCs; direct public-table writes are a separate boundary       | `tests/invoices/persistence.test.mjs:619–702` submits forged immutable fields and compares the stored invoice after invalid attempts; `:178–190` denies direct writes and compares the row; `:848–891` checks approved snapshot/attribution, update denial and final equality; `tests/contracts/persistence.test.mjs:190–216` checks anonymous/forged creators and denied direct mutation | Does not complete later-phase history/concurrency obligations or certify every deployment's RLS configuration                       |
| Anonymous CRM response/cache boundary                            | protectedCrmPath → middleware anonymous response; worker adds private/no-store to protected responses   | `tests/contracts/http.test.ts:113–163` checks exact roots/descendants, anonymous response type/cache and zero mutation callbacks; `scripts/smoke.mjs:42–62,70–85` includes anonymous dashboard, rejected login and post-signout denial checks                                                                                                                                             | Static source review is not a new real-cookie/middleware run; do not invent a header assertion absent from a given smoke step       |
| Fixture credentials in inspected response/header/asset audiences | S-08 request helper and built client scan                                                               | `scripts/smoke-employees.mjs:61–93` searches supplied private fixture values in bodies/headers; `:295–304` recursively scans built client assets                                                                                                                                                                                                                                          | Does not universally certify customer PII, arbitrary error text, sign-in redirects or hosted telemetry                              |
| Customer draft becomes visible to a different browser user       | ContractForm uses draft helpers; Layout activates signed-out draft user on signout submission           | `tests/contracts/draft.test.ts:59–85` checks another user's recovery, user switch, explicit clear/signout, and preservation of unrelated storage                                                                                                                                                                                                                                          | Helper storage semantics are not proof of every browser lifecycle/real signout failure; application records remain shared by design |

No new test priority is inferred from a missing test name. This table describes inspected source assertions, not a fresh execution result. Existing persistence checks are retained as evidence, not rerun or expanded into Phase 2/3 work.

### 3. Completed paths explicitly excluded

`context/foundation/test-plan.md`, §3 selected ledger, records scheduler and replacement-failure privacy with implemented real-layer assertions. Their tests, research, recorded mutation evidence and review artifacts were not reopened. No additional HTTP status, Error-cause variant or neighboring RPC failure is selected simply because that individual branch lacks its own canary case.

### 4. Sign-in redirect observation: facts versus unsupported conclusions

**Inspected path:** SignInForm posts email/password to `/api/auth/signin` (`src/components/auth/SignInForm.tsx:43`); the handler calls the existing Supabase client and `auth.signInWithPassword`, then redirects errors using `encodeURIComponent(error.message)` (`src/pages/api/auth/signin.ts:5–16`). The sign-in page reads the query parameter and passes it into the form (`src/pages/auth/signin.astro:5–13`).

**Existing assertion:** The starter smoke submits a wrong password and expects an error redirect; its comparison accepts any suffix after the configured error prefix (`scripts/smoke.mjs:65–69,94–98`). It does not assert an allowlisted error payload or exclusion of synthetic private fields in Location. The S-08 smoke authenticates fixtures through its SDK client (`scripts/smoke-employees.mjs:104–118`), so its CRM response scanner is not a sign-in-route URL assertion.

**SDK evidence:** Installed Auth SDK message extraction reads string fields such as msg/message/error_description/error and constructs Auth errors (`node_modules/@supabase/auth-js/src/lib/fetch.ts:61–69,79–158`). This confirms that a provider-message string can reach the route; it does not demonstrate that a real response contains a password, token or customer PII. Percent encoding handles URL syntax, not a private-field redaction policy.

**Unresolved before a new test recommendation:** Define the materially distinct prohibited URL audience/field hypothesis under R6, identify the relevant supported error/source contract, and locate an affordable way to execute the real route with a fake Auth boundary. The current contract-test compiler and existing helper tests do not establish an auth-route module-injection seam. Do not introduce a custom source-rewriting loader, a new framework or a production extraction merely to manufacture a test case. This bounded pass did not implement or prototype a seam.

This is a retained observation and targeted research lead, not a declaration that the route is safe, a confirmed vulnerability, or a request to execute another equivalent provider-error experiment.

### 5. Cheapest next work, signal and stopping rule

The cheapest useful next step is a read-only Phase 1 evidence/audience reconciliation, with a single bounded disposition for the auth-URL observation. It can reuse current source assertions and accepted prior execution records without new infrastructure, browser/DB work or runtime tests. Its output should separate: supported current assertions, recorded historical verification, unverified audiences, and a genuinely new candidate that has a complete independent oracle and real boundary seam.

Do not open a new runtime test change unless that disposition identifies a materially different protection with clear cost/signal. If the auth-URL lead remains ungrounded or equivalent, record that limit and stop rather than broadening the audit. No test budget, synthetic failure matrix, new production seam or parent-rollout completion is recommended by this research.

## Code References

- `src/lib/employees/authorization.ts`, `http.ts`, `service.ts`; `src/pages/api/employees/index.ts` — trusted and deferred privileged work.
- `tests/employees/http.test.ts:16–100`; `scripts/smoke-employees.mjs:160–245,271–304` — inspected substantive provisioning/output assertions.
- `tests/invoices/persistence.test.mjs:178–190,619–702,848–891` — direct-write and immutable-field persisted assertions.
- `src/pages/api/auth/signin.ts:13–16`; `scripts/smoke.mjs:65–69,94–98` — retained URL observation and assertion limit.
- `tests/contracts/draft.test.ts:59–85`; `src/layouts/Layout.astro`; `src/components/contracts/ContractForm.tsx` — draft helper behavior and wiring.

## Architecture Insights

Existing layers prove different things: helper zero-call checks protect command gating, real persistence tests protect database consequences, and built response/asset scans protect their supplied output audiences. Missing composition or audience coverage is not automatically a high-value new test; a different behavior, independent oracle and feasible real seam must be named. Two completed child changes do not mechanically complete the broader Phase 1 row.

## Historical Context and Related Research

Supported with scope limits: S-08 provisioning/output and S-07 invoice-history requirements have matching inspected assertions. Their old execution reports remain historical evidence, not newly run gates. The two completed diagnostic research documents and current canonical ledger are retained unchanged; neither becomes blanket R5/R6 certification.

## Open Questions and Limits

No new implementation decision is requested because no test implementation is recommended. The auth-URL audience/error-contract/seam classification is an explicit next research output, not a hidden assumption. A future focused test or production change requires a new concrete proposal and authorization. This research is complete for the bounded comparison/fallback recommendation, not an exhaustive coverage audit. No runtime tests, installs, application requests, production/guide edits, commits, merges or publication occurred.

## Authorized Phase 1 closure follow-up — 2026-12-13

This human-authorized implementation/integration follow-up supersedes the earlier read-only recommendation and authorization statements, preserving their provenance. The original comparison did not establish completeness.

Selected gap: signin.ts:13–16 forwards provider-controlled text into Location, then signin.astro renders that query parameter. Installed Auth SDK fetch.ts:61–69,79–158 accepts msg/message/error_description/error strings. Canonical R6 independently prohibits private fields in unintended error audiences. An anonymous browser URL is distinct from invoice forms and scheduler callers. S08 also favors usable feedback without provider internals; its provisioning-specific contract is not misrepresented as a login specification. Encoding does not redact. Synthetic provider text can establish application disclosure without claiming a real provider incident.

Real seam: installed Wrangler createTestHarness supports built Astro config, secret overrides, worker.fetch, captured runtime logs and close (cli.d.ts:963–1113). A Node HTTP server on an ephemeral loopback port supplies the real SDK's response. No route mocks, source rewriting, framework or production extraction is necessary. Failure supplies synthetic customer/credential canaries; success supplies synthetic session/user data. Assert exact password-grant request/credentials at trusted fake Auth, generic visible failure/no session, and dashboard/session-cookie success. Inspect Location/body/headers/runtime logs. Close resources in finally.

Explicit exit map (existing anchors remain in the matrix above): trusted provisioning role, anonymous/employee/spoof/revoked/cross-origin denials and zero privileged helper calls; strict provisioning fields/fixed employee role/unchanged existing credentials; anonymous/forged/direct contract/invoice write denial with stored-row equality including protected approved/revision fields; private/no-store CRM and intentional shared access; fixture-secret exclusion from inspected responses/headers/client assets; draft user-switch/signout isolation; scheduler/replacement diagnostic protections with retained mutation evidence and fresh regressions; new sign-in failure URL protection with success control. Fresh existing persistence/S08 gates require separately named session-labelled loopback infrastructure. Historical reports alone do not close the phase.

Limits: these grounded boundaries do not certify every hypothetical provider/telemetry failure or Phase2 snapshots/rollback and Phase3 overlap/response-loss. No ownership/rate-limit contract invented. Unsafe/unavailable mandatory gate leaves Phase1 incomplete. Installed Node24 is not CI Node22. Retained Docker project is outside test targets and must not be reset or used for fixture writes.
