# Sentry setup research

## Approved project and current versions

The exact handoff installer ran once, installed CLI4.8.0 and explicitly confirmed authentication. No device approval was requested. The handoff process environment was cleared after exit. Fresh read-only listing found no projects and one team; after the human's explicit single-project approval, `ingart/10devs` was created as `node-cloudflare-workers` under team `ingart`, without additional projects/teams/monitors/default alert rules. Its public DSN is held only in ignored setup-local environment configuration. Normal CLI credential storage was not inspected.

Registry lookup and installation resolved `@sentry/astro` and `@sentry/cloudflare`11.27.0, compatible with installed Astro7/Cloudflare adapter14/Workers Node compatibility. No automatic dependency advisory fixes or install-script trust changes were performed.

## Authoritative APIs and runtime boundaries

- [Agent setup guide](https://docs.sentry.io/ai/agent-setup/get-started.md): manual setup, real app-originated error verification, user approval for account changes/deployment, explicit source-map follow-up. The human overrides the default multi-project suggestion with one project/DSN.
- [Astro on Cloudflare manual](https://docs.sentry.io/platforms/javascript/guides/astro/manual-setup/cloudflare.md): Astro6+ and adapter13+ use Cloudflare runtime instrumentation. The human specifically requests middleware integration instead of replacing the existing custom Worker entry.
- Installed `@sentry/astro/build/types/integration/types.d.ts` exposes `enabled: {client,server}` and `autoInstrumentation.requestHandler`. Use client true/server false and no automatic server middleware. Its integration source guards Worker wrapping behind server enablement.
- Installed `@sentry/cloudflare/build/types/request.d.ts` exports public `wrapRequestHandler` from `@sentry/cloudflare/request`. Root `_INTERNAL_wrapRequestHandler` is not the public entry point. The wrapper accepts `{options,request,context}`; its implementation establishes invocation isolation and uses the real context's `waitUntil` for flushing. Call `setAsyncLocalStorageAsyncContextStrategy` once, then retain a request scope around the original auth/route callback.
- Installed adapter `dist/utils/cf-helpers.js:23–26` sets `locals.cfContext` to the actual execution context; corresponding declarations type it as `ExecutionContext`. Deprecated `locals.runtime.ctx/env` throw. Runtime env comes from `cloudflare:workers`, not a fabricated context.
- Existing `src/worker.ts` owns protected response headers and scheduled invoice generation. Preserve it exactly; no cron monitor is created or claimed.

## Privacy and verification constraints

SDK11 defaults collect broad context. Explicit exhaustive `dataCollection` disables identity, cookies, headers/bodies/query values, AI/GraphQL/MCP data, DB data, queue values, stack variables and source context lines. Before-send filters additionally allowlist event/log/span/breadcrumb output; defaults alone are insufficient. Preserve useful sanitized source-file/line frames and bounded operation/category/status, never raw provider/private messages, cause, SQL, entity IDs, tokens, cookies, headers or customer data. Warn/error console capture must pass through the same boundary. Do not blanket-disable error capture.

Tracing is1.0 in local/development/test setup and0.1 in production. Disable trace propagation to downstream services unless separately justified. Replay/Feedback and automatic source-map upload are off. Build local maps for review only; uploading requires approval and must never read or commit an auth token.

First verify real built Worker and browser envelopes against local fake ingest, including canaries, API503/private headers, request isolation and actual `cfContext` behavior. All automated regressions use blank or fake DSNs, never approved external ingest. Only after these gates pass, notify the orchestrator and trigger temporary timestamped server/browser errors through the actual app init. Find exact issues with CLI, report title/message/URL and actual stack readability, and remove temporary triggers exactly. Do not resolve issues without the human's yes. Local external ingestion does not verify production deployment delivery.
