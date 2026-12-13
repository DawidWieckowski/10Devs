# Replacement failure observability — execution

## Baseline and retained probe

The audited branch started from actual local main `2bb23d5709691b8bc137a86e51c6c13d6385b79c`, preserving the prior Phase 2 source branch. Main was dirty only with unrelated toolkit/AGENTS/assets; fresh preservation snapshots include file inventory/hashes, raw index/entries/flags, runtime, refs and prior E2E/Phase 2 evidence. No audit edit touched production source.

Retained throwaway copy: `C:/Users/Bucoglowaty/AppData/Local/Temp/10devs-4-observability-20261214-002623/probe` (Windows short TEMP alias refers to the same directory). It contains baseline tracked source, node_modules junction, `observability-probe.mjs`, built output and `probe-baseline.json`. Rerun there with telemetry disabled: `npm run build`, then `node observability-probe.mjs baseline` against original source or `node observability-probe.mjs fixed` after copying the verified source changes. The same six catalog cases and assertions remain in one script. No real credentials or hosted tracker are needed. All local HTTP servers/Worker harnesses close in finally; retain the copy for before/after reproduction.

Baseline build succeeded. Actual backend/transport/null-result failures returned generic private/no-store 503; stale409, invalid422 (zero RPC), success303 controls passed. All six had zero Worker log entries. Provider SQL/message/token/email canaries stayed out of response bodies/headers and Worker logs. This proves local diagnostic absence, not missing production collection.

## Phase 1 — Regression first

The new real-SDK composition regression compiled successfully, then failed the explicit `Unexpected failure must emit exactly one error event` assertion against unchanged production source. Its independently specified schema excludes raw Error/provider fields and IDs, verifies one event for unexpected paths, quiet expected domain/auth/validation/success paths and retained generic failure. Existing R6 tests were not edited. Author reviewed the oracle and baseline identity; no independent approval is implied. The roadmap has no matching change ID and was left untouched. Production delivery remains unknown.
