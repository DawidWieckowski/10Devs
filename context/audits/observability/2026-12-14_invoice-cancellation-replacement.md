---
type: observability-audit
date: 2026-12-14 00:26
mode: audit
commit: 2bb23d5
branch: orchestrator/m3l4-e2e/replacement-observability
dirty_tree: false
areas: [invoice-cancellation-replacement]
area_source: user
runtime_proof: partial
error_tracker: none found in inspected application; local Worker logs observed
previous_report: null
findings: { critical: 0, high: 2, medium: 0, low: 0 }
---

# Observability audit — invoice cancellation/replacement

## 1. Result

One confirmed mechanism is selected for the authorized fix: unexpected replacement RPC/result/exception failures lose diagnostic identity before a framework error boundary can observe them. The real API already returns a safe 503; no false 200 or successful redirect was demonstrated. A separate authentication classification concern remains static and out of scope. Missing external monitoring configuration is not a finding.

## 2. Capture model

**In repo:** Astro SSR and Cloudflare adapter are configured at `astro.config.mjs:9–16`; server secret schema is :19–21. `src/worker.ts:6–11` delegates to Astro and adds private/no-store. Middleware resolves the user before `next` (`src/middleware.ts:5–23`). No application tracker initialization/capture boundary was found in the inspected package/source/config searches. `wrangler.jsonc:14–16` enables platform observability, :3 names the Worker and :13 disables preview cron. Application logging at this baseline consists of aggregate scheduler info and fixed failure output (`src/lib/invoices/scheduler.ts:66–72`). No application scrubbing/sampling/release-init code was found. These bounded source observations do not establish production delivery.

The independent read-only plumbing auditor inspected installed Astro 7.3.2: uncaught route errors are logged from stack/message then rendered as 500 (`node_modules/astro/dist/core/routing/handler.js:101–123`), and middleware-owned exceptions likewise (`core/middleware/astro-middleware.js:46–68`). Cloudflare forwards `waitUntil` and calls rendering (`node_modules/@astrojs/cloudflare/dist/utils/handler.js:77–87`). These boundaries cannot receive errors already converted to ordinary values. Supabase 2.116.0/PostgREST normally returns detailed error results for transport and HTTP errors (`postgrest-js/src/PostgrestBuilder.ts:292–318,345–356,446–481`); repository :187 discards them. Optional OTel dependency/propagation is not proof of configured capture.

The scheduled entry awaits and passes its promise to `waitUntil` (`src/worker.ts:13–20`); it is not replacement-triggered fire-and-forget. No replacement-specific streaming/background mechanism was established.

**Outside repo:** The human answered that production monitoring is UNKNOWN and authorized local Worker-log capture. Production collection/retention, status alerts, forwarding, issue creation, sampling, deployment identity/source-map upload and responder delivery are unverified assumptions. They are not root causes. No vendor/account/configuration or hosted event was touched.

## 3. What the local Worker observed

Baseline code was read-only. A tracked-source archive at the audited commit was built in an isolated temp copy. The same real API POST, middleware, SDK, repository, rewrite and rendered page ran against local synthetic Auth/RPC endpoints. `createTestHarness().getLogs()` captured actual Worker events; subprocess console alone was not treated as platform capture.

| Probe                                               | Actual wire response                     | Worker log entries | Verdict                                                  |
| --------------------------------------------------- | ---------------------------------------- | ------------------ | -------------------------------------------------------- |
| Backend HTTP error with hostile diagnostic canaries | 503, generic body, private/no-store      | 0                  | Visible failure, no application operation/cause category |
| Dropped local transport                             | 503, generic body, private/no-store      | 0                  | Same diagnostic loss                                     |
| Malformed null RPC payload                          | 503, generic body, private/no-store      | 0                  | Same diagnostic loss                                     |
| Expected stale revision                             | 409, private/no-store                    | 0                  | Expected domain response; no error noise needed          |
| Invalid form revision                               | 422, private/no-store; zero RPC calls    | 0                  | Expected validation response                             |
| Successful replacement control                      | 303 to exact successor, private/no-store | 0                  | Correct success; no failure event needed                 |

All six rows are observed locally, not production claims. Hostile provider messages/details/SQL/token/email canaries were absent from response bodies/headers and Worker logs. The synthetic invoice content intentionally displayed to the authenticated user is a separate permitted audience.

## 4. Systemic mechanisms and findings

| ID  | Location at baseline                                                         | Category           | Severity | User/responder consequence                                                                                                                                                                                                                        | Fix direction                                                                                                                                                          |
| --- | ---------------------------------------------------------------------------- | ------------------ | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P1  | `src/lib/invoices/repository.ts:182–200`; `src/lib/invoices/http.ts:354–372` | identity-lost      | high     | RPC errors, transport results, malformed data and callback exceptions collapse to unavailable. User receives correct 503; application logs cannot distinguish operation/stage/backend/transport/payload failures. External spans may still exist. | Emit one bounded privacy-safe operation/stage/category/status event at the owning boundary; preserve generic 503 and expected-domain quietness. Selected fix only.     |
| P2  | `src/middleware.ts:9–20`; `src/lib/contracts/http.ts:75–84`                  | flattened-response | high     | Unexpected Auth failure can become user-null and ordinary 401, indistinguishable from signed-out state in application output.                                                                                                                     | Investigate expected session versus unexpected infrastructure classification separately while retaining fail-closed access. Static-only, unfixed, outside this change. |

P1 is deduplicated with the plumbing auditor's same finding, not counted twice. The reasonable privacy mapping discards too much operational identity; the fix must not reverse privacy by logging raw Error/provider fields. P2 is a different mechanism, not permission to expand this fix.

## 5. Recommended fix and limits

Fix P1 first through `replacement-failure-observability`: preserve the response contract and emit fixed operation/stage/category with validated numeric HTTP status only. Do not copy raw messages, code strings, details, stack/cause, SQL, URLs, identifiers, customer values, headers, cookies or tokens. Do not report expected auth/validation/stale/domain outcomes as errors. No universal alert-delivery or security-vulnerability claim follows.

## 6. Method and retained harness

The area audit and spot-checks were performed by the implementation author. A separate worker supplied a read-only plumbing audit anchored to main `2bb23d5`, with installed framework/SDK references and a bounded 66-file lexical sweep: 38 unbound catches, no bound catches/promise catch calls, two console calls, six single-argument scheduler Error constructors, no explicit capture calls; three comment-only optional-storage catches were justified, not findings. Counts are patterns, not incidents. No false-success mechanism was established.

The retained probe path and exact rerun recipe are recorded in the associated change's execution document. Its six-case catalog is `replacement-v1`; baseline results are saved separately. The copy was not committed or deployed, and its local servers/harness were closed in finally. No browser, DB, external tracker or production network request ran. The dated baseline report is immutable; later verification belongs in a new report or execution evidence.
