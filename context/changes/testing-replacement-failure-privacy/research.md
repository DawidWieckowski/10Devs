---
date: 2026-12-13T01:22:46.0272724+01:00
researcher: Codex worker 10devs-3
git_commit: c4e1e01b9ae27d663b8d19d3b6c4130084392b05
branch: orchestrator/scheduler-privacy/phase-one-gap-research
repository: 10Devs
topic: "Highest-signal remaining Phase 1 diagnostic privacy gap after scheduler protection"
tags: [research, testing, invoice-replacement, diagnostic-privacy, phase-1]
status: complete
last_updated: 2026-12-13
last_updated_by: Codex worker 10devs-3
---

# Research: Cancellation and replacement failure diagnostic privacy

## Research Question

Within the remaining Phase 1 R5/R6 scope, compare existing coverage and select one high-value uncovered scenario. Prioritize history immutability and unauthorized provisioning/crafted-input/private-output concerns without treating intentional shared employee access as a defect. Identify an independent oracle, the actual path and cheapest useful non-e2e proof. Research and plan only; execute no tests or setup.

## Summary

Select **R6: a failed cancellation/replacement RPC exposes upstream private diagnostics through the application's returned failure state or console output**. This is the highest-signal gap demonstrated among the inspected candidates, not an exhaustive ranking of uninspected application surfaces. It targets the approved-invoice operation the human considers sensitive, without duplicating existing history or provisioning assertions.

The production repository currently returns `unavailable` for provider errors/caught exceptions, and the HTTP helper returns a generic 503 failure form (`src/lib/invoices/repository.ts:176–201`; `src/lib/invoices/http.ts:334–373`). No vulnerability or live leak was demonstrated. The missing protection is a behavior assertion that sends canary-bearing dependency diagnostics through those real layers and checks their output audience. The existing replacement failure test injects result kinds, rather than exercising that translation (`tests/invoices/http.test.ts:392–405`).

The independent oracle is the canonical guide's R6 permitted/prohibited audience requirement (`context/foundation/test-plan.md:39,50`), corroborated by the S-07 contract for cancellation/replacement failures without provider leakage (`context/archive/2026-12-06-cancel-and-replace-approved-invoice/plan.md:46`). A fake outbound transport with real HTTP helper, repository and installed Supabase SDK supplies the smallest useful proof. No DB, browser, real authentication, credentials or application network request is needed for this diagnostic boundary.

## Detailed Findings

### 1. Covered alternatives considered first

| Candidate | Existing assertion actually inspected | Selection result |
| --- | --- | --- |
| Ordinary employee/anonymous provisioning or editable-role spoofing | `tests/employees/http.test.ts:16–43` asserts denial status and zero privileged callback calls; `authorization.test.ts` checks trusted metadata; `scripts/smoke-employees.mjs:160–187,271–293` uses real account/session spoofing, revocation, absent-secret and signup paths | Do not duplicate these specific S-08 checks; this is not blanket R5 certification |
| Crafted invoice fields rewrite immutable context | `tests/invoices/persistence.test.mjs:619–702` directly submits malformed/forged RPC payloads and compares the stored invoice after invalid attempts; `http.test.ts:93–147,362–390` rejects unexpected fields/revisions before persistence | These inspected rules already have meaningful assertions, beyond names/status alone |
| Direct writes or correction reopen approved history | `persistence.test.mjs:175–190` denies direct writes and compares the stored row; `:848–891` checks approved snapshot/attribution, direct update denial and final equality; `:1091–1156` retains cancelled business/approval fields and rejects editing/regeneration | Prefer reusing existing protections rather than new permutations of covered history rules |
| Failed cancellation/replacement dependency leaks diagnostics | `http.test.ts:392–405` supplies `unavailable`; real repository mapping and private provider diagnostics are absent from this test | Selected executable gap at the helper/repository/SDK composition boundary |
| Scheduler diagnostic privacy | Canonical guide `:61–66` records completed selected-scenario coverage; `tests/invoices/scheduler.test.ts` contains the real wrapper canary assertions | Already covered; preserve unchanged |

The inspected S-07 built smoke rejects anonymous, foreign-origin and forged requests and checks saved history and successful replacement (`scripts/smoke-invoice-replacements.mjs:161–207`). Its request helper reads status/body but does not inject private provider errors (`:71–81`). Its later checks cover successful history navigation, correction and scheduling, not the selected forced dependency-failure output (`:208–263`). These existing checks remain valuable and are not replaced.

S-08's `safe()` checks fixture credentials in inspected bodies/headers and scans client assets (`scripts/smoke-employees.mjs:61–93,295–304`). That is real output coverage, but its scenarios do not drive a cancellation/replacement RPC failure with synthetic private diagnostics. The existing edit and approval helper tests reject callback Errors and check safe message text (`tests/invoices/http.test.ts:171–173,322–338`); they exercise other operations and do not test this repository/SDK mapping.

Negative coverage findings are bounded to the inspected invoice/employee tests, relevant smoke scripts, and text searches across `tests/` and `scripts/` for the replacement symbol, provider diagnostics and console capture. No claim concerns historical manual observations or uninspected hosted tooling.

### 2. Actual entry path and observed safeguards

1. Middleware obtains the user from `auth.getUser()` and guards protected paths (`src/middleware.ts:6–27`). The route passes the verified identity into `submitInvoiceReplacement` (`src/pages/api/invoices/[id]/replace.ts:5–15`). This research does not replace middleware with a claimed real-auth test.
2. The helper validates identity, origin, identifier, exact confirmation fields and reviewed revision before invoking its dependency (`src/lib/invoices/http.ts:334–359`, shared boundary `:41–47`). Existing boundary tests already cover those checks.
3. The route's callback invokes real `cancelAndReplaceInvoice`, which calls `client.rpc("cancel_and_replace_invoice", { invoice_id, expected_revision })`; provider error or a caught exception becomes `unavailable` (`src/lib/invoices/repository.ts:176–201`). An unexpected successful shape can also enter its catch; it is not necessary to multiply cases for this smallest proposal.
4. The helper's `unavailable` branch returns a failure form with status 503, a generic message and `reloadRequired: true` (`http.ts:343–345,371–372`). The route stores that form in locals and rewrites to the review page with private/no-store (`replace.ts:16–28`). The page uses the submitted status/message and skips loading the invoice when a submitted form exists (`src/pages/invoices/[id]/replace.astro:9–19,88–97`).

The proposed test stops at the returned helper form, before Astro rewrite/rendering. It can assert the form intended for the caller and any unexpected thrown error/console output, but cannot certify final HTML, middleware/cookie handling, response headers, hosted logs or a real persisted outcome. A synthetic success response can prove the existing 303 successor redirect and safe request shape without pretending that an invoice was persisted.

### 3. Cheapest useful proof and fake/real boundary

Extend the already selected `tests/invoices/http.test.ts`; its compiler inclusion and explicit invoice-script selection are present (`tsconfig.contract-tests.json:17–18`; `package.json:24`). Keep the existing callback-level tests intact. Invoke the real helper with a callback that calls the real repository using a real installed Supabase client. Inject **per-client** `global.fetch` at client creation, rather than mocking the helper, repository or `client.rpc`.

The inspected installed SDK types expose `global.fetch` and `accessToken` (`node_modules/@supabase/supabase-js/src/lib/types.ts:254,271`). A synthetic public API key, fixed fake bearer token through `accessToken`, persistence/refresh disabled and a fixed loopback URL allow hermetic construction without loading credentials/session files. `fetchWithAuth` routes through custom fetch and attaches credential headers (`node_modules/@supabase/supabase-js/src/lib/fetch.ts:58–99`). These local SDK bytes are setup feasibility evidence, not a separately executed test or a hosted-provider guarantee.

Two representative failures have distinct signal: an HTTP 503 PostgREST error document with private canaries in message/details/hint, and a rejected transport Error with separate message/stack/cause canaries. The inspected SDK translates rejected fetch diagnostics into error fields (`node_modules/@supabase/postgrest-js/src/PostgrestBuilder.ts:293–360`). Its inspected retry policy excludes POST from retryable methods (`src/fetchWithRetry.ts:39–42,110–114`; `src/types/common/common.ts:30`, under the same package), so the later test should verify one intercepted RPC attempt without waiting on timers. Verify these installed interfaces during future setup; no dependency changes are proposed.

Capture console arguments through test-context mocks without forwarding; inspect returned forms and any thrown Error's message/stack/cause recursively. Use cycle-safe inspection and synthetic canaries; plain JSON serialization of Errors is insufficient. Restore console sinks in `finally`, validate restoration on an intentionally failing fixture callback, and serialize cases sharing console state. Per-client fake fetch must have no outbound fallback; a global network-denial guard can make accidental default transport fail locally.

For both dependency failures, require a resolved generic 503 form with refresh guidance, no success response/Location and no private canaries in form/console/unexpected caller error. A success control should receive a valid synthetic successor UUID and assert a 303 to that identifier, private/no-store on the helper's response, a body containing only invoice ID/revision, and authentication confined to the fake request headers. The bearer is a permitted audience at that fake transport, not real employee authentication proof.

### 4. Cost, sensitivity and limitations

The selected seam adds no DB setup, browser, Docker, real network, framework or production injection seam. Its maintenance cost is a small extension of one existing test file, with local fixture/observation helpers. It detects a concrete possible regression such as raw repository `error` logging, which can retain correct 503 behavior and therefore escape current status assertions.

Future deliberate-break proposal: temporarily log the raw provider error inside this repository function and require the console canary assertion to fail. Independently turn the helper's selected `unavailable` branch into a success redirect and require its visible-failure assertion to fail. Save exact production bytes/hash before each experiment, collect output in temp, restore in `finally` and require restored green. A repository rethrow alone may still be sanitized by the HTTP catch; do not count that defense-in-depth behavior as an escaped public error or demand a false red.

No real operation runs during this research. The later fake RPC test cannot establish database rollback, unchanged approved snapshots, row-level policy enforcement or authenticated authority; existing real persistence/S-08 tests retain those roles. No conclusions advance Phase 2/3/4 or close R5, broad R6 or all Phase 1.

## Code References

- `src/pages/api/invoices/[id]/replace.ts:5–28` — real route and rendering handoff.
- `src/lib/invoices/http.ts:334–373` — strict command and sanitized unavailable result.
- `src/lib/invoices/repository.ts:176–201` — real RPC and provider-error translation.
- `tests/invoices/http.test.ts:362–405` — existing command/failure tests, callback-level boundary.
- `tests/invoices/persistence.test.mjs:619–702,848–891,1091–1156` — inspected substantive forged-input/history protections.
- `scripts/smoke-employees.mjs:160–245,271–304` — provisioning/role/output coverage not duplicated.
- `context/foundation/test-plan.md:39,50,56–66` — accepted risk and partial rollout state.

## Architecture Insights

There are independent sanitization layers: SDK error shape, repository result reduction, HTTP safe failure form, then Astro rendering. Testing the first application layers together supplies new signal without moving to end-to-end testing. An employee acting on another employee's CRM record remains an allowed use, corroborated by the shared persistence and S-08 smoke controls; no ownership restriction belongs in this change.

## Historical Context

Supported: S-07 explicitly requires failures without provider leakage (`context/archive/2026-12-06-cancel-and-replace-approved-invoice/plan.md:46`). Its saved successful smoke/history evidence remains supported by the inspected script; it does not become an assertion on this forced failure shape. Supported with a scope limit: S-08 response/asset credential protection exists in its smoke, but does not imply cancellation-RPC diagnostic coverage. No archive is edited or historical evidence relabelled as a new runtime result.

## Related Research

`context/changes/testing-scheduler-diagnostic-privacy/research.md` covers a different output boundary and explains Error inspection/isolation patterns. Its implemented assertions and accepted provenance remain unchanged.

## Open Questions

No unresolved domain decision blocks the smallest plan. Runtime feasibility is statically grounded in installed SDK interfaces and remains unexecuted. Authorization for future implementation is required because the current task expressly stops after research/planning. The proposed ledger delta must remain unapplied until real implementation and verification evidence exists.
