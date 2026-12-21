<!-- IMPL-REVIEW-REPORT -->

# Sentry setup implementation review

Reviewed 2026-12-21 against all three plan phases, including the subsequently completed external privacy exit. Review used two serial author lenses because no PR/native review was authorized. This is not independent or provider approval.

## Verdict

IMPLEMENTATION AND RECEIVED PRIVACY VERIFIED, 8/8 criteria evidenced. No unresolved local implementation defect remains; inherited dependency advisories remain explicit warnings. Production delivery and uploaded source-map quality are not verified. Serial author review is not independent/native/provider approval.

## Lens 1: Plan drift

- Phase 1 matches: compatible SDK versions pinned by lock; pure exhaustive privacy controls; hostile-data negative assertions and useful event/frame/operation positive controls; compiler and deliberate-break detection.
- Phase 2 matches: Astro client-only integration; server middleware uses public Cloudflare request wrapper, real adapter cfContext and async context strategy. Existing Auth callback/order/fail-closed behavior and private-response headers are preserved. Custom Worker and scheduled handler are byte-identical to baseline. Runtime fake-ingest and real app proofs exercise init/flush, safe503, logs and traces; original R6 tests are unchanged.
- Phase 3 complete: actual server/browser issues, logs/traces and observed stack quality recorded; temporary routes removed exactly; all local gates, zero residue and preservation verified. The separately approved sensitive-field union now produces empty IP and [Filtered] geo in exact fresh server/browser events. Independent read-only received-event cross-check confirms the result; the final criterion is complete.
- Planned adaptation: SDK11 uses @sentry/cloudflare/request public subpath and dataCollection settings. Explicit SDK inference-prevention metadata/IP null was added after real received-event evidence exposed ingestion enrichment. No Auth/P2 behavior expansion.
- No extra account projects, monitors, Replay/Feedback, ledger/archive/CI changes, hosted migrations, main integration, source-map upload or publication.

## Lens 2: Safety, reliability and conventions

Reviewed the complete changed configuration, middleware, environment types, shared policy, tests, package/lock diff and change documentation. Compared preserved middleware behavior with baseline and used existing Node/Playwright/disposable harness conventions.

- Error/log/span/transaction/breadcrumb output is reconstructed from fixed fields and bounded allowlists. No arbitrary provider payload, SQL, entity/customer identifiers, URL/query/header/cookie, raw message/cause or stack variables are retained. Frame file/line positions remain useful; dynamic frame context/function values are omitted.
- Fixed SDK metadata and null IP sentinel have explicit unit and actual transport assertions. Logs and streamed spans retain SDK privacy envelope semantics. Fresh received-event geo redaction is separately proven, not inferred from local assertions.
- Browser default session/conversation integrations are removed, Replay/Feedback are absent, sendDefaultPii=false and exhaustive collection categories are disabled. Navigation and console breadcrumbs are sanitized. Trace propagation to downstream services is disabled; local rate1.0, production0.1.
- Actual SDK request isolation/real execution context is used, not a fake fallback. The test scope does not claim a new concurrency or transaction proof. Expected domain/auth outcomes remain quiet and all previous authorization/privacy/scheduler cases pass.
- Runtime test finally closes servers/harness; disposable fixture ownership is checked before writes, SMTP is unusable, and all fixtures/fault objects are zero before labelled resource removal. Root runtime configuration is restored.
- Package changes add only the approved SDK dependency closure and scoped test scripts. Existing dependency advisories are reported rather than silently fixed. No trust/credential-store change is included.
- No source-map/account deployment action is encoded; SDK upload/release features are disabled. Missing-auth build-plugin warnings are observed, not answered by supplying credentials. Local maps are retained only for authorized local reading.

### F1 — Received network geolocation required ingestion scrubbing

Severity: WARNING, now resolved for future verified events.
Decision: FIXED WITH EXPLICIT HUMAN APPROVAL. Only sensitiveFields received the approved five-field union. After 338 seconds, exact fresh actual-app server/browser events have empty IP and [Filtered] geographic values, with no user tag/request/extra/canaries. Independent read-only cross-check confirmed both IDs. Redaction is not key removal. Historical events remain unchanged; no resolution/deletion occurred. Safe before/after keys and event evidence are recorded in execution.md.

### F2 — Sentry stacks remain compiled without uploaded maps

Severity: OBSERVATION. Impact: known diagnostic-quality limitation.
Decision: RECORDED LIMIT. Local exact-source reconstruction maps the two throw sites to source lines, but Sentry itself has no uploaded maps/source context. No claim of complete source-map quality. Upload/account changes require separate approval.

### F3 — Scheduled handler outside request instrumentation

Severity: OBSERVATION. Impact: scope boundary.
Decision: RECORDED LIMIT. Existing custom scheduled Worker function remains unchanged and smoke-tested. No cron monitor or scheduled Sentry capture configuration is claimed.

## Validation and decisions

See execution.md for exact gate counts, valid compiled mutant red/exact restoration/green, issue/event links, retained probe paths and privacy-setting proposal. No test assertions were weakened, no retries/skips added, and no unrelated source was changed. The human authorized the narrow hosted sensitive-field correction and local evidence commit. No main integration or publication is authorized.

### F4 — Inherited dependency advisories remain unresolved

Severity: WARNING. Impact: separately scoped dependency remediation.
Decision: RECORDED, NOT REMEDIATED. Read-only exact-baseline/current audits both show the same 23 affected packages/versions (16 moderate, 5 high, 2 critical); no new Sentry normal/optional closure finding or dev-to-production promotion. Thirteen package names appear in non-dev graphs, ten only in dev; graph membership is not deployed reachability proof. npm reports fixes for all, but compatibility/runtime exposure is not assessed here. No upgrades or audit fix were authorized/performed. See execution.md for package attribution. This inherited warning prevents any claim of zero material dependency risk.
