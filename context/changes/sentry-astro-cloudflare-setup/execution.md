# Sentry setup execution evidence

## Result and boundary

The isolated branch is based on actual local main 0ee525b. SDK code is locally verified. The approved project-sensitive-field change now redacts received geolocation; fresh event proof and exact semantics are recorded below. Production delivery is unverified. No deployment, publication, main integration, monitor, source-map upload or issue resolution occurred.

CLI 4.8.0 was installed and authenticated once during the approved handoff. Both SDKs are 11.27.0. Only the approved ingart/10devs project was created. Public DSN is held in ignored setup-local configuration; no authentication/handoff credentials are committed or read from credential storage. Installation reported 23 dependency advisories (16 moderate, 5 high, 2 critical); no unrelated dependency fix or install-script trust changes were made.

## Real application capture

The actual built Astro/Workers application initialized each SDK. Temporary server route threw through the real request handler/execution context and returned HTTP500; the browser page waited for SDK readiness and its user-clicked handler threw. This was not a standalone captureException script. Advance notices preceded both external rounds.

- Server issue: https://ingart.sentry.io/issues/169970515/
- Browser issue: https://ingart.sentry.io/issues/169970594/
- Initial messages: Sentry setup server/browser error 1797891028702.
- Corrected messages: Sentry setup server/browser error 1797891310137.
- Corrected server event: d8df15b0644642c1b7d67a8d594d819c.
- Corrected browser event: 14501f5633be459b8f19f036edbb934b.
- Environment local-setup; release 10devs@setup-1797891310137.

Both timestamped warn logs were received. Initial correlated traces were confirmed with one server span and twelve browser spans. Incoming application canaries, actor/customer identity, arbitrary provider messages, URL query, cookie/header and extra context were absent. This is separate from network identity inferred at ingestion.

Initial received events contained inferred IP/geo. The correction emits fixed sdk.settings.infer_ip=never and user.ip_address=null after allowlist reconstruction. Fresh events prove no stored IP value or user tag, but country/city/region remain populated. No actual network identity values are included in this report. Earlier synthetic events retain their existing enrichment and have not been deleted or resolved.

## Approved project privacy change

Only ingart/10devs: PUT /api/0/projects/ingart/10devs/ with sensitiveFields merged from current [] to [city, subdivision, region, country_code, ip_address]. Existing dataScrubber=true and dataScrubberDefaults=true remain; all other settings remain unchanged. The human subsequently approved and this exact single-field update was applied. Safe-key before/after snapshots confirm all other inspected privacy values unchanged. It affects future ingestion, not historical events; fresh received-event validation passed after propagation.

Official evidence: https://www.sentry.help/en/articles/13964201-can-i-disable-ip-geolocation-for-gdpr-compliance and https://docs.sentry.io/api/projects/update-a-project/ . SDK IP controls: https://docs.sentry.io/platforms/javascript/configuration/apis/ . Empty geo has no documented suppress-inference guarantee; no fabricated location is used.

## Stack quality

Sentry stores canonical app file/line/column frames, without raw function/private stack data. Browser frames are minified; source-map quality in Sentry is not complete. A build-only reconstruction of retained exact probe sources mapped the server throw to src/pages/sentry-setup-server.ts:8 and browser throw to src/pages/sentry-setup.astro:19 using local maps. Mapping input digests and outputs are retained; nothing was uploaded. Any upload requires a separate concrete source/privacy review and approval. Temporary routes were removed with exact source-hash guards after each run and after local mapping.

## Local gates

- Compiler and privacy policy: 4/4, no skips.
- Real built Worker fake-ingest transport: 1/1; useful safe operation/status error, log and trace; API503 generic body/private headers; stale409, invalid422, success303; expected outcomes quiet; explicit inference-prevention payload assertions.
- Existing focused P1/R6/scheduler: 53/53.
- Invoice suite including persistence/atomic rollback: 108/108.
- Contracts: 35/35.
- Replacement smoke: 7/7, including actual scheduled Worker behavior.
- Existing E2E: 3/3 after final policy change (also 3/3 preceding run); retries0, no skips or weakened assertions.
- Astro: 0 errors, 0 warnings, 7 existing hints. ESLint/dashboard check: 0 errors, 6 existing warnings. Build and git diff --check pass.

Automated runtime tests used fake or blank DSNs. Disposable local backend used current production migrations, ownership guards and labelled isolated containers/network; no retained reset or hosted write. Final users/contracts/invoices/history/fault triggers/functions/sequences all zero. Owned stack and probes were stopped; original runtime-file state restored.

## Sensitivity and restoration

A temporary production policy mutation returned raw events before scrubbing. TypeScript compiled successfully; the intended test failed with the hostile private message instead of Application error (three assertions failed overall). An unconditional finally restored exact bytes, hash BE95929C724A3F40FB6DE33E82B1E11F85F9BC056B970F619466F430FDF6285E; restored hash BE95929C724A3F40FB6DE33E82B1E11F85F9BC056B970F619466F430FDF6285E. Fresh compiler/policy tests passed 4/4. No mutant is staged. This check is entirely local and sends no telemetry.

## Retained proof location

Working probe sources, raw envelopes, event/trace/log records, gate logs, local maps and source digests remain in the session temporary directory recorded by the 10devs-4-sentry-handoff-path pointer. The reusable probe is serve-proof.mjs; mapping proof is local-map-proof.mjs/readable-stack-proof.json; final-zero-residue.json records cleanup. These are working evidence, not shipped source files or credentials. The consolidated human artifact holds the durable summary.

## Environment setup for later authorized use

Browser initialization reads PUBLIC_SENTRY_DSN, PUBLIC_SENTRY_ENVIRONMENT and PUBLIC_SENTRY_RELEASE at build time through Astro public environment fields. Server initialization reads PUBLIC_SENTRY_DSN, SENTRY_ENVIRONMENT and SENTRY_RELEASE from actual Worker bindings. The same approved public DSN is used for both. Empty DSN disables server instrumentation and browser sending; ignored .env.sentry-setup is loaded only by the explicit manual probe, not ordinary suites. Authentication/upload credentials never belong in these public values. Production configuration/deployment remains a separate authorized operation. No cron monitor is configured.

## Bounded dependency advisory comparison (2026-12-21)

Read-only npm audit --package-lock-only --json ran against the current lock and an isolated copy of the exact 0ee525b package/lock, without installation or remediation. Both return the same 23 advisory-bearing packages: 16 moderate, 5 high and 2 critical. All affected versions already exist in the baseline; no new advisory package, affected version or dev-only-to-production promotion was introduced by this change. Traversing the two SDKs' normal/optional dependency closure finds no affected audit node; existing peer/framework risks remain.

Thirteen affected package names have non-dev lock nodes: @cloudflare/vite-plugin, astro, css-select, css-what, fast-uri, miniflare, semver, svgo, undici, vite, wrangler, ws and zod. Ten are dev-only: @eslint/config-array, @typescript-eslint/eslint-plugin, @typescript-eslint/parser, @typescript-eslint/type-utils, @typescript-eslint/typescript-estree, @typescript-eslint/utils, cross-spawn, eslint, minimatch and typescript-eslint. semver additionally has dev-only nodes. Non-dev dependency classification includes Astro/Cloudflare build tools; it is not proof that each package is reachable in the deployed Worker.

The critical findings are pre-existing cross-spawn (dev-only) and vite (non-dev framework/build graph). High findings are pre-existing @cloudflare/vite-plugin, miniflare, undici, ws and zod. npm reports fixAvailable=true for all 23; exact remediation compatibility and runtime exploitability were not investigated or tested in this bounded attribution. No npm audit fix, upgrade, exploit or PoC was run. These remain material inherited dependency warnings requiring separately scoped remediation, not a clean dependency-security verdict. Raw comparisons and node/version attribution remain in audit-current.json, audit-baseline.json and audit-attribution.json in the retained working proof directory.

## Approved privacy verification completion

The human explicitly approved only the union of city, subdivision, region, country_code and ip_address into ingart/10devs sensitiveFields. The existing list was empty. Only sensitiveFields was submitted in the PUT. Readback is [city, country_code, ip_address, region, subdivision]. Before/after dataScrubber=true, dataScrubberDefaults=true, scrubIPAddresses=false, relayPiiConfig=null and safeFields=[] are unchanged. No other project/account setting, monitor or issue was modified.

The CLI unexpectedly ignored --fields without JSON mode during the initial read, returning a broad project object. This was reported immediately; working snapshots were overwritten with explicit safe-key projections, and no unrelated token value is retained in these snapshots or evidence. No credential-store access occurred. Subsequent verification relies only on selected safe keys, not a broad configuration dump.

The fresh fixture launched 338 seconds after the setting change, within the documented propagation window. Advance notice preceded the actual app-originated server throw and visible browser-button throw. Environment local-setup; release 10devs@setup-1797892549865. Exact fresh events:

- Server eb4c18baa0ee4a678099f3698f525b00, received 2026-12-21 23:35:56 Europe/Warsaw; https://ingart.sentry.io/issues/169970515/ .
- Browser 7512fbb3e5e648d5841a72db64afa269, received 2026-12-21 23:36:16 Europe/Warsaw; https://ingart.sentry.io/issues/169970594/ .
- Titles are Error: Sentry setup server error 1797892549865 and Error: Sentry setup browser error 1797892549865.

For both full received events, user id/email/username/IP/name/data are empty; geo.country_code, geo.city and geo.region are exactly [Filtered]. These are redaction placeholders, not actual locations and not removed keys. User tag, request and extra context are absent; synthetic private canaries are absent. An independent read-only MCP cross-check confirmed these exact event IDs and semantics. Historical events remain unchanged and may retain their original network enrichment; no issue was resolved or deleted.

Both fresh warn logs were received, with correlated traces 29d56f15d25e445cad9c64d38a373f16 (server, one span) and ea90d8950e184ad3a4456daf1566c87f (browser, twelve spans). Four detailed log/trace records contain no canaries or populated identity/location fields. CLI reported one missing span-detail warning while the trace itself and remaining spans were present; complete span-detail availability is not claimed.

Focused compiler/privacy tests passed 4/4 again; actual proof build and final blank-DSN build passed. Existing full gates remain valid because only account settings and documentation changed; no implementation/test/config source changed. Temporary route bytes were guarded/restored exactly, ignored runtime files were preserved, preview/proof processes stopped, and no owned test containers/networks remain. All 8/8 plan criteria are now evidenced, with inherited dependency warnings and compiled-stack/production-delivery limitations retained. The new raw proof is in privacy-approved-round under the original retained working directory; safe privacy-setting snapshots remain at its parent. No source-map upload, deployment, publication or main integration occurred.
