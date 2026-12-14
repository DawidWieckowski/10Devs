---
type: observability-audit
date: 2026-12-14 02:16
mode: verify
commit: 842c1c6
branch: orchestrator/m3l4-e2e/replacement-observability
dirty_tree: false
areas: [invoice-cancellation-replacement]
area_source: user
runtime_proof: observed
error_tracker: local built-Worker error logs; production delivery unverified
previous_report: context/audits/observability/2026-12-14_invoice-cancellation-replacement.md
findings: { critical: 0, high: 1, medium: 0, low: 0 }
---

# Verification — replacement failure diagnostics

## Changes since baseline audit

| Previous finding                                                 | Status                         | Evidence                                                                                                                                                                                                                                      |
| ---------------------------------------------------------------- | ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P1 identity loss at replacement error/result/callback boundaries | Fixed locally                  | Fixed structured operation/stage/category/status event; real built API and Worker logs verified using the same six-request catalog, with exact event schema/count and privacy assertions. Production collection/alert delivery is unverified. |
| P2 unexpected Auth failure reclassified as anonymous             | Not re-checked; static/unfixed | Middleware and authentication code are unchanged. This separate concern is outside the authorized fix. Its prior high rating is retained, not a new runtime finding.                                                                          |

No false-success or missing-vendor-configuration finding was established. The original safe failure contract remains intact; diagnostics have been added without exposing raw errors.

## Capture model and assumptions

The baseline report records the full in-repo capture model and separate read-only plumbing evidence. This change adds only `src/lib/invoices/replacement-diagnostics.ts`, imported by the replacement repository and HTTP callback catch. It writes one JSON string at console.error level. The operation/event are fixed; stage/category are code literals; upstream status is an integer 100–599 or zero. No Error/provider object, message, code string, stack/cause, SQL, URL, identifier, customer field, credential, header or cookie enters the reporter. Expected domain/auth/validation outcomes and success do not emit failure events. It does not initialize a vendor SDK or create an external sink.

The human answered that production monitoring is UNKNOWN. Local Worker capture is proven; deployed log collection, retention, filtering, forwarding, alerting, source maps and responder delivery remain outside-repo unverified assumptions. No production event/account/configuration or deployment occurred.

## Same built-Worker catalog, observed before and after

Both versions were built in the same retained throwaway source copy against local synthetic Auth/RPC endpoints. Each row uses the actual API POST, real SDK/repository/HTTP flow, page rewrite and rendered response. Worker events are from Wrangler `createTestHarness().getLogs()`, not subprocess console interception.

| Failure/control                              | Wire status before → after   | Baseline Worker logs | Fixed Worker logs                                                |
| -------------------------------------------- | ---------------------------- | -------------------- | ---------------------------------------------------------------- |
| Backend HTTP503 with hostile diagnostics     | 503 → 503                    | 0                    | Exactly one error event: rpc / rpc_error / upstream503           |
| Dropped connection at local service boundary | 503 → 503                    | 0                    | Exactly one error event: rpc / rpc_error / upstream500           |
| Malformed null RPC result                    | 503 → 503                    | 0                    | Exactly one error event: result / invalid_response / upstream200 |
| Expected stale                               | 409 → 409                    | 0                    | 0                                                                |
| Invalid form revision                        | 422 → 422; zero RPC          | 0                    | 0                                                                |
| Successful replacement                       | 303 → 303 to exact successor | 0                    | 0                                                                |

All six preserve private/no-store. Failure body stays generic. Provider message/details/SQL/token/email canaries remain absent from body, headers and Worker logs. The event schema contains exactly five allowed fields. Expected direct HTTP auth denial and other RPC domain outcomes are additionally quiet in the focused composition tests.

The dropped connection is converted to HTTP500 by the local Workers service boundary, so that SDK result legitimately receives rpc_error/upstream500. Direct Node SDK rejection separately receives transport_error/upstream0. The first after-probe exposed this difference; the final catalog reran both original and fixed builds with exact observed status/category assertions, rather than weakening status/privacy checks or examining raw error fields. Categories describe the observed boundary, not a proven hidden network root cause. Callback and repository thrown exceptions are covered hermetically; no claim that the built catalog injected those two shapes is made.

## Sensitivity, gates and limits

A no-op reporter mutant in the throwaway production source copy built successfully, then failed the intended actual Worker missing-event assertion. Finally restored exact reporter bytes/hash, confirmed worker source unchanged, rebuilt and reran the fresh six-case catalog green. Original/restored/worker SHA256: `b4b0a01eb5239e9f6ca5a5cc594b788f4036f83f3c0d372209844e4a34887bcb`. No mutant was staged or committed.

Focused observability/unchanged R6 HTTP/scheduler: 53/53; full invoices: 108/108 (includes the newly registered 14-node regression); contracts: 35/35; built replacement smoke: 7/7. Compiler, scoped ESLint, Astro check, full lint and build pass. Seven existing Astro hints and six existing lint warnings remain. The full suites used only the labelled disposable backend and synthetic accounts, with exact direct-SQL actor binding and final zero fixture/probe residue. Owned containers/network/volume are removed and runtime bytes restored.

The full implementation review uses two serial author lenses, not independent/native/provider approval. A separate worker supplied static plumbing evidence only. No main integration, canonical ledger, archive, CI or publishing change occurred. See [execution evidence and retained probe location](../../changes/replacement-failure-observability/execution.md) for reproduction, setup diagnostics, preservation and explicit scope limits.
