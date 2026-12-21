# Privacy-safe Sentry setup implementation plan

## Overview

Configure the approved single Sentry project using current manual Astro/Cloudflare APIs on the isolated setup branch. Preserve existing authentication, API failure/privacy, Worker cron/header behavior and main checkout. The human has authorized execution and expected synthetic app verification; account/deployment/source-map permissions remain bounded as recorded in change.md.

## Current State Analysis

Base is actual local main `0ee525b`. CLI4.8.0 is authenticated; the approved `ingart/10devs` project/public DSN exists. Both SDKs are installed at11.27.0; no app instrumentation has yet changed. Existing P1 diagnostics are safe JSON console.error and R6 tests reject private provider output. Middleware runs Auth before protected route dispatch; the custom Worker retains scheduled generation/private headers.

## Desired End State

Browser/server share PUBLIC_SENTRY_DSN and apply exhaustive privacy controls while retaining useful errors, safe logs and traces. Middleware uses actual Astro7 cfContext and SDK request isolation, with original auth semantics intact. Fake-ingest runtime tests prove emitted payload safety before any external test. Timestamped server/browser errors from the running app reach the approved project and are shown with exact issue links/readability. Production deployment remains unverified; any source-map upload is a separate approved step.

## What We're NOT Doing

No additional project/team/monitor, Replay/Feedback, arbitrary console/provider payload export, hosted DB write, real email, auth/P2 behavior fix, custom Worker replacement, canonical ledger/archive/CI change, main integration or publication/deployment. No auth-store inspection, committed credentials or unattended external regression traffic.

## Implementation Approach

Use the 10x change/research/plan/implement chain with regression-first privacy tests. Keep shared output filters pure/type-checked. Configure client via sentry.client.config.js and Astro client-only integration. Initialize Cloudflare async context once and wrap the existing middleware callback with the public request handler and real execution context. Reuse safe P1 console output; capture warn/error through supported integrations without broad payload forwarding. Local environments sample all traces; production configuration samples0.1.

## Phase 1: SDK contract and privacy regression

### Changes Required

**Files:** package.json/lock (approved SDK install), `src/lib/observability` policy/options, focused observability tests and test-runner registration.

**Intent:** Establish a useful explicit output allowlist before network instrumentation.

**Contract:** SDK versions and actual request/context APIs are recorded. Exhaustive collection settings disable PII/context categories. Error/log/span/breadcrumb tests use hostile messages, nested private payloads, query/entity IDs, cookies/headers and stack variables; allowed operation/category/status and safe source frames survive. Tests must detect reporting/privacy regressions, not only mirror implementation.

### Success Criteria

#### Automated

- Policy tests and compiler pass with negative canaries and positive error/frame/operation controls.

#### Manual

- Author reviews approved single-project scope, SDK API/context and privacy boundary before middleware changes.

## Phase 2: App integration and fake-ingest runtime proof

### Changes Required

**Files:** astro.config.mjs, sentry.client.config.js, src/middleware.ts, user-owned environment types/examples, SDK options and focused built-app tests.

**Intent:** Instrument actual client/server init without replacing existing Worker behavior.

**Contract:** Astro enabled client true/server false, no automatic server middleware/upload. The existing auth callback/order and private response behavior are preserved inside actual request scope/wrapRequestHandler. Use locals.cfContext and runtime env, not fake execution contexts. Server/browser fake-ingest checks exercise actual app errors, safe warn/error logs and traces; capture API503/privacy and isolation without sending externally. Existing Worker source and cron remain exact.

### Success Criteria

#### Automated

- Real built app fake-ingest proof preserves useful error/log/trace capture, privacy and actual execution-context/request isolation.
- Existing API503/R6/scheduler/authorization gates pass with external sending disabled.

#### Manual

- Author reviews complete code diff, environment/rate defaults and lack of unintended upload/account effects.

## Phase 3: Notified external verification and closeout

### Changes Required

**Files:** Temporary app-origin test triggers (removed exactly), normal execution/review docs and one consolidated evidence artifact.

**Intent:** Verify the approved ingestion path, then leave a safe local reviewable result.

**Contract:** Notify the orchestrator before synthetic transmission. Trigger actual app server/browser errors and permitted traces/logs; poll exact issues, show title/message/URL and inspect stack readability. Source-map upload requires a concrete separate approval if needed; prepare local maps without upload. Do not resolve test issues without yes. Remove only temporary triggers, preserve existing files/bytes, and run appropriate full regression/E2E/static/build with fake/blank DSNs. Preserve main files/index/archives/runtime/refs/evidence, stop owned services and record limits.

### Success Criteria

#### Automated

- Exact synthetic server/browser issue receipt is confirmed, with trace/log results and observed stack quality recorded; temporary triggers restore exactly.
- Appropriate full regression/E2E/static/build gates and protected-state/cleanup checks pass; no external regression traffic or credential changes leak into commits.

#### Manual

- Full serial review has no unresolved material finding; production/source-map permissions, test-issue resolution offer and remaining limits are explicit.

## Testing Strategy

Pure policy tests prove useful safe outputs. Built Worker/browser tests use local fake ingest and synthetic services, with an explicit positive event control and all-channel canaries. Reuse original P1/R6 privacy, scheduler, auth, invoice/contract and E2E cases; do not weaken them to accommodate SDK behavior. Expected external sends are limited to the approved, notified temporary app proof. No source-map upload or issue resolution is implied by verification permission.

## References

- [Research](research.md) and [change scope](change.md).

## Progress

### Phase 1: SDK contract and privacy regression

#### Automated

- [x] 1.1 Policy tests and compiler pass with negative canaries and positive error/frame/operation controls.

#### Manual

- [x] 1.2 Author reviews approved single-project scope, SDK API/context and privacy boundary before middleware changes.

### Phase 2: App integration and fake-ingest runtime proof

#### Automated

- [x] 2.1 Real built app fake-ingest proof preserves useful error/log/trace capture, privacy and actual execution-context/request isolation.
- [x] 2.2 Existing API503/R6/scheduler/authorization gates pass with external sending disabled.

#### Manual

- [x] 2.3 Author reviews complete code diff, environment/rate defaults and lack of unintended upload/account effects.

### Phase 3: Notified external verification and closeout

#### Automated

- [x] 3.1 Exact synthetic server/browser issue receipt is confirmed, with trace/log results and observed stack quality recorded; temporary triggers restore exactly.
- [x] 3.2 Appropriate full regression/E2E/static/build gates and protected-state/cleanup checks pass; no external regression traffic or credential changes leak into commits.

#### Manual

- [x] 3.3 Full serial review has no unresolved material finding; production/source-map permissions, test-issue resolution offer and remaining limits are explicit.

## Verified exit and remaining limits

All 8/8 criteria are evidenced. The human approved only the five-field sensitiveFields union; fresh actual app events prove IP/identity empty and geographic fields redacted to [Filtered], not removed. Independent received-event cross-check confirmed exact event IDs. Historical events remain unchanged. Inherited dependency advisories and compiled Sentry frames remain documented limits; production delivery is unverified. No source-map upload, deployment, publication or main integration occurred. See execution.md and implementation-review.md.
