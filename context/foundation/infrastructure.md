---
project: 10-devs
researched_at: 2026-10-16
recommended_platform: Cloudflare Workers Free
runner_up: Netlify
context_type: mvp
tech_stack:
  language: TypeScript
  framework: Astro 7.3.2 / React 19
  runtime: Cloudflare workerd
  adapter: '@astrojs/cloudflare 14.3.1'
  deployment_cli: Wrangler 4.131.1
---

## Recommendation

**Deploy on Cloudflare Workers, starting with the Free plan.**

The user selected Cloudflare after reviewing the comparison and risks. Minimum monthly cost is the primary constraint; one region is sufficient, no platform familiarity should influence the choice, and external services such as Supabase are acceptable. The initial interview answer requiring persistent processes was explicitly revised: scheduled invoice jobs are sufficient, with no always-running worker or WebSocket requirement. This change supersedes the earlier Fly.io recommendation.

Keep Supabase for PostgreSQL and authentication. Use a scheduled Worker handler for bounded invoice catch-up work, with database-enforced uniqueness and transaction-safe replacement logic. No Containers or continuously running server is required. Start at $0 Cloudflare hosting only if measured resource consumption fits Free limits; this is a target, not a guarantee. Workers Paid starts at $5/month when its increased limits are needed. [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/)

The upstream tech-stack hand-off still names cloudflare-pages. For this installed adapter, the effective target is **Workers**, not Pages: current Astro Cloudflare adapters removed Pages support. This document records the deployment correction without rewriting the upstream hand-off. [Astro Cloudflare adapter](https://docs.astro.build/en/guides/integrations-guide/cloudflare/)

## Platform Comparison

Research used official documentation and pricing on 2026-10-16. Each criterion scores Pass = 2, Partial = 1, Fail = 0. These are tooling scores, not a substitute for compatibility and cost analysis. The cost-first shortlist favors Free eligibility and avoiding adapter migration; no numerical cost penalty is hidden in the totals.

| Platform | CLI-first | Managed/serverless | Agent-readable docs | Scriptable deploy API | MCP/integration | Total / 10 | Cost-first outcome |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Cloudflare Workers | Pass | Pass | Pass | Pass | Pass | 10 | First: possible $0 hosting and existing adapter |
| Netlify | Pass | Pass | Pass | Pass | Pass | 10 | Second: Free possible, credit budget and adapter migration |
| Fly.io | Pass | Partial | Pass | Pass | Partial | 8 | Third: small paid machine, more operational work |
| Railway | Partial | Pass | Pass | Pass | Pass | 9 | Higher recurring floor; arbitrary older-version rollback requires dashboard |
| Render | Pass | Pass | Pass | Pass | Pass | 10 | Predictable paid service, but Free sleeping conflicts with reliable scheduled work |
| Vercel | Pass | Pass | Pass | Pass | Pass | 10 | Commercial CRM cannot assume personal/noncommercial Hobby eligibility |

All six support a feasible JavaScript/TypeScript architecture after the relevant adapter changes. No persistent-process exclusion applies after the user's clarification. Core services used in this recommendation have no beta label in the consulted docs. Where research found no explicit lifecycle declaration, status is recorded as unlabelled, not certified GA. Preview features are not prerequisites for the chosen architecture.

**Cloudflare.** Workers provides request-driven JS/TS, static assets, scheduled handlers, secrets, CLI deploy/rollback/logs, Markdown documentation, official MCP tools and Git integration. D1, KV, R2 and Queues are optional; none replaces Supabase in this decision. At 10k–100k monthly requests, a small app may remain Free, but the Free daily request and per-invocation CPU limits still apply. Containers are a separate architecture with additional billing, not needed here. [Pricing](https://developers.cloudflare.com/workers/platform/pricing/), [CLI](https://developers.cloudflare.com/workers/wrangler/commands/workers/), [agent docs](https://developers.cloudflare.com/docs-for-agents/), [MCP](https://developers.cloudflare.com/agents/model-context-protocol/cloudflare/servers-for-cloudflare/), [Containers pricing](https://developers.cloudflare.com/containers/platform/pricing/)

**Netlify.** Managed SSR functions, scheduled functions, previews, official MCP and agent-readable documentation suit request-based apps. Requires replacing the Cloudflare adapter. Free has 300 monthly credits; requests cost 2 credits per 10k, bandwidth 20 credits/GB, and compute 10 credits/GB-hour. Requests alone therefore consume 2–20 credits at the comparison traffic level; builds, assets, transfer and compute must also fit. No continuous process is offered. Default function region is Ohio; custom region selection requires Pro/Enterprise. CLI deploy and logs are available; artifact rollback may use the dashboard/API. [Pricing](https://www.netlify.com/pricing/), [function configuration](https://docs.netlify.com/build/functions/configuration/), [Astro deployment](https://docs.astro.build/en/guides/deploy/netlify/), [agent tools](https://docs.netlify.com/build/build-with-ai/agent-setup-guides/agent-setup-overview/)

**Fly.io.** Containerized Node can run web and worker processes on a small VM; the developer handles more sizing, lifecycle and deployment configuration than with Workers. Indicative published baseline: one shared-cpu-1x 512 MB machine around $3.32/month plus regional transfer; at 1–10 GB Europe/North America egress, roughly $3.34–$3.52. Region, machine count and uptime change the bill. Requires the Node adapter and container packaging, which were not implemented. Deploy and logs use flyctl; rollback redeploys an earlier image and does not automatically restore configuration or data. MCP maturity was not fully verified, so integration earns Partial. [Pricing](https://fly.io/docs/about/pricing/), [deploy reference](https://docs.fly.io/flyctl/cmd/fly_deploy), [official forum rollback guidance](https://community.fly.io/t/how-to-ideas-rollbacks/12517)

**Railway.** Managed containers, Git deployments, regional hosting, database templates and official MCP provide a convenient operational loop. Hobby has a $5/month minimum including usage; illustrative 512 MB resident memory and 0.05 average vCPU plus 1–10 GB transfer costs approximately $6.05–$6.50/month. This is an estimate, not a per-request tariff. Requires a Node adapter migration. Deploy and logs use railway up and railway logs; arbitrary prior-version rollback currently requires the dashboard and is subject to image retention. Redeploy/restart are not equivalent to rollback. [Pricing](https://docs.railway.com/pricing), [recovery](https://docs.railway.com/guides/roll-back-bad-deploy), [MCP](https://docs.railway.com/ai/mcp-server), [Markdown index](https://docs.railway.com/llms.txt)

**Render.** Managed web services, background workers, cron, Postgres and Key Value provide a complete MVP environment. The smallest paid persistent web service is $7/month; a separate worker adds another instance. Hobby includes 5 GB bandwidth, with additional transfer at $0.15/GB. Free instances sleep after idle periods. Requires a Node adapter migration. CLI and API provide deterministic deployment and logs; artifact rollback uses dashboard/API rather than an invented CLI command. Official operational MCP is available; the documentation-specific MCP is explicitly experimental and is not required. [Pricing](https://render.com/pricing), [Free limits](https://render.com/docs/free), [CLI](https://render.com/docs/cli-reference), [rollback](https://render.com/docs/rollbacks), [agent support](https://render.com/docs/llm-support)

**Vercel.** Managed Astro SSR, CLI deploy/rollback/logs, Markdown docs, previews and official MCP are operationally strong. Requires the Vercel adapter. Hobby is for personal noncommercial use; budget roughly $20/month for one Pro deploying seat before additional usage, rather than treating this business CRM as automatically free. Supabase remains external. WebSocket serving entered public beta in June 2026 and container runtime is beta; neither is needed for this selected request/scheduler architecture. [Plans](https://vercel.com/pricing), [Hobby restrictions](https://vercel.com/docs/plans/hobby), [Astro](https://vercel.com/docs/frameworks/frontend/astro), [MCP](https://vercel.com/docs/agent-resources/vercel-mcp), [WebSocket beta](https://vercel.com/changelog/websocket-support-is-now-in-public-beta)

### Shortlisted Platforms

#### 1. Cloudflare Workers Free (Recommended)

Lowest target hosting bill, no adapter migration, and scheduled handlers match the revised requirement. Benchmark authentication, SSR and invoice processing before relying on Free. If a limit is exceeded, optimize/batch work or explicitly approve upgrading; never silently enable paid services.

#### 2. Netlify

Potentially free alternative with strong managed tooling. Credit consumption, function regional constraints and an adapter change make it less attractive than the already compatible Workers setup.

#### 3. Fly.io

Low-cost paid fallback when conventional Node or continuous processes become necessary. It introduces container and VM configuration, and its paid baseline is avoidable under the present requirements.

## Anti-Bias Cross-Check: Cloudflare Workers Free

The user selected Cloudflare after reviewing the following risks. These checks identify failure modes; they do not certify production readiness.

### Devil's Advocate — Weaknesses

1. Free permits only 10 ms CPU per HTTP request or Cron invocation. SSR, auth and invoice batches need measurement; low request volume alone does not prove eligibility.
2. A schedule does not guarantee exactly-once effects. Concurrent, repeated or interrupted processing needs database uniqueness and transaction-safe logic.
3. workerd is not a conventional Node server; runtime-dependent packages require compatibility testing.
4. Supabase can become the principal cost or availability constraint even when Cloudflare hosting is free.
5. Separate preview and production databases, logs and secrets are operational work that the free price does not eliminate.

[Worker limits](https://developers.cloudflare.com/workers/platform/limits/), [Node compatibility](https://developers.cloudflare.com/workers/runtime-apis/nodejs/), [Supabase plans](https://supabase.com/pricing)

### Pre-Mortem — How This Could Fail

Six months after launch, the team discovers that free hosting became an assumption rather than a measured operating constraint. The homepage works during testing, but authenticated server rendering consumes more CPU than expected. Some requests fail under the Free plan, while nobody monitors resource-limit errors.

Invoice generation initially processes a handful of contracts successfully. As contracts accumulate, one scheduled invocation attempts to generate every overdue period at once. The batch exceeds its execution allowance midway through processing. The next run starts again, and missing database uniqueness constraints allow duplicate records.

A timezone shortcut creates another problem: the scheduler runs in UTC, but billing dates are interpreted inconsistently around Polish daylight-saving changes. Staff see invoices appear on unexpected dates.

During a quiet period, the database becomes unavailable, and scheduler failures go unnoticed. Recovery exists only as a manual action. The platform choice fails because the team never verifies CPU headroom, bounded batches, database availability, or automatic catch-up. The low-cost architecture could have worked, but its failure modes were left untested.

### Unknown Unknowns

- Free Cron handlers have the same 10 ms CPU allowance as Free HTTP handlers. Database/network waiting is excluded from CPU time; local processing is not. Move suitable transactional work into PostgreSQL and keep batches bounded, then measure both database and Worker load.
- Cron executes in UTC. Use an explicit Europe/Warsaw business timezone and derive contract periods from their original date, including month-end handling and daylight-saving transitions.
- Astro 7.3.2 with @astrojs/cloudflare 14.3.1 uses workerd through the Cloudflare Vite integration for local development. npm.cmd run dev is the primary app dev workflow; a separate generic Pages dev workflow is inappropriate. A scheduled handler still needs implementation and testing.
- Supabase Free lists 500 MB database storage and 5 GB egress and can pause after one week of inactivity. Do not assume an always-available database or intentionally use scheduling as a promise against provider pausing policies.
- Worker rollback does not undo database migrations or reverse invoices already created.

[Limits](https://developers.cloudflare.com/workers/platform/limits/), [Cron scheduling](https://developers.cloudflare.com/workers/configuration/cron-triggers/), [adapter behavior](https://docs.astro.build/en/guides/integrations-guide/cloudflare/), [Supabase pricing](https://supabase.com/pricing), [rollback](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/)

## Operational Story

- **Preview deploys**: Use isolated non-production Worker environments/version previews or branch builds. Give previews separate test credentials and data; do not enable production invoice schedules there. Add access protection before sharing CRM previews. Preview creation and fork-PR secret availability depend on the selected integration; this research does not configure it. [Previews](https://developers.cloudflare.com/workers/configuration/previews/)
- **Secrets**: Store production SUPABASE_URL and SUPABASE_KEY in Worker environment/secrets, not source control. Local workerd secrets belong in an ignored .dev.vars file. Account members with appropriate permissions can replace secrets; plaintext secret values are not retrieved through normal Wrangler secret listing. Use least-privilege deployment credentials. A scheduler requiring elevated database permissions needs a separate server-only credential; never expose it to a browser or request handler indiscriminately. Rotate by updating the provider credential and Worker secret, then test access and revoke the old credential. [Secrets](https://developers.cloudflare.com/workers/configuration/secrets/)
- **Rollback**: Inspect deployments, then use npm.cmd exec -- wrangler rollback VERSION_ID after approval. Verify the homepage, auth and scheduled processing afterward. No measured time-to-revert is claimed; it depends on access, verification and deployment state. Database migrations and prior business effects require separate recovery. [Rollback](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/)
- **Approval**: For this proposed operating policy, an agent may read logs, inspect configuration and run local checks unattended. Human approval is required before initial production publication, enabling paid plans, rotating production credentials, destructive database actions, or a rollback with business impact. No deployment or account change is authorized by this research document alone.
- **Logs**: Read runtime logs with npm.cmd exec -- wrangler tail WORKER_NAME --format json. Inspect deployment status through Wrangler deployment commands and build logs through the chosen Git integration/CI provider. Record job start/end, processed period counts and errors without customer data or credentials. Alert on failed jobs and stale successful-run timestamps. [Tail CLI](https://developers.cloudflare.com/workers/wrangler/commands/workers/), [Workers Logs](https://developers.cloudflare.com/workers/observability/logs/workers-logs/)

## Risk Register

| Risk | Source | Likelihood | Impact | Mitigation |
| --- | --- | --- | --- | --- |
| SSR/auth exceeds Free CPU allowance | Devil's advocate | M | H | Measure production-like authenticated requests; monitor exceededCpu; approve Paid only if needed. |
| Catch-up batch terminates partway | Pre-mortem | M | H | Bound batch size, persist progress and retry remaining periods safely. |
| Duplicate invoice generation | Devil's advocate | M | H | Database uniqueness for active contract/period invoices plus transactions; preserve explicit cancelled/replacement links. |
| Missed invoices after outage | Pre-mortem | M | H | Scan all due unprocessed periods every run; alert when successful-run timestamp becomes stale. |
| Incorrect month-end/DST dates | Unknown unknowns | M | H | Explicit business timezone; test January 31, leap years, DST and contract-end inclusion. |
| Supabase unavailable or quota exhausted | Research finding | M | H | Monitor availability/storage/egress, retain catch-up state and define an approved upgrade/export path. |
| Preview creates production invoices | Devil's advocate | M | H | Isolate credentials and databases; disable production schedules in preview. |
| Secrets exposed or excessive scheduler privileges | Unknown unknowns | M | H | Server-only secrets, least privilege, protected logs and separate scheduler authorization. |
| Cloudflare-specific package incompatibility | Devil's advocate | M | M | Test packages using the installed workerd dev environment before selecting dependencies. |
| Code rollback conflicts with database state | Unknown unknowns | M | H | Backward-compatible schema changes and explicit data recovery; verify old code before rollback. |
| Unplanned paid services or usage | Research finding | M | M | Stay on Free initially; inventory optional bindings/services; require approval before paid activation. |
| Outdated Pages hand-off causes wrong deployment | Research finding | H | M | Treat Workers as the effective target; reconcile upstream deployment wording in a separate approved edit. |

## Getting Started

These are implementation hand-off steps, not commands executed by this research. Installed versions were inspected: Astro 7.3.2, @astrojs/cloudflare 14.3.1, Wrangler 4.131.1. The installed Wrangler deploy, rollback and tail help commands were checked. Its Cloudflare adapter peers require Astro ^7.2.0 and Wrangler ^4.125.0, which these installed versions satisfy.

1. Keep the current Cloudflare adapter and Workers configuration. Select a project-specific Worker name in wrangler.jsonc; do not scaffold a second app or use a Pages deployment command. Configure Supabase and keep local .dev.vars ignored.
2. Use npm.cmd run dev in PowerShell for workerd-backed local development. The npm.cmd wrapper avoids this machine's blocked npm.ps1. Implement a scheduled handler using the Astro adapter's custom Worker entry support or a separate small scheduler Worker; an ordinary Astro route alone is insufficient. Define a UTC Cron schedule and calculate periods in the business timezone. Test scheduled execution through the Vite/Workers local scheduled-event mechanism on the actual dev port. [Adapter custom entry](https://docs.astro.build/en/guides/integrations-guide/cloudflare/), [Cron local testing](https://developers.cloudflare.com/workers/configuration/cron-triggers/)
3. Implement bounded, transaction-safe invoice generation and catch-up. Test duplicate invocations, interrupted batches, cancellation/replacement history, month-end dates and expiry boundaries. Measure Worker CPU and Supabase usage before claiming Free viability.
4. Run npm.cmd run build and the relevant lint/type/auth checks. Authenticate Wrangler using npm.cmd exec -- wrangler login; after the account/environment is selected, configure SUPABASE_URL and SUPABASE_KEY through protected platform settings or npm.cmd exec -- wrangler secret put NAME. Enter values interactively; do not paste secrets into documentation or command history.
5. After reviewing the built artifact and approving production publication, deploy with npm.cmd exec -- wrangler deploy. Verify auth, access controls, logs, schedule execution and retry behavior. Use a workers.dev URL initially if avoiding a domain purchase; add a domain only when needed.

## Out of Scope

The following were not implemented or evaluated beyond MVP decision needs:
- Docker image configuration
- CI/CD pipeline setup
- Production-scale architecture (multi-region, HA, DR)
- Deployment, account creation, paid-plan activation or secret provisioning

No application code, upstream hand-off, CI configuration or production account was changed by this research.
