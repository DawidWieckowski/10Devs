# First Automatic Contract Invoice Verification and Rollout

## Scope

S-02 creates one first invoice per contract, due on the original contract start date in Europe/Warsaw. Already-due new saves are atomic. A five-minute UTC cron processes future-start and pre-existing S-01 contracts when due. It does not create recurring periods, multi-period catch-up, approvals, payments, PDFs, or deliveries; those remain separate changes.

Each event handles one batch of at most 100 missing first periods, ordered by start date and contract ID. PostgreSQL row locks and the unique contract/due-date constraint protect overlapping runs. Delayed processing retains the original due date, even for ended contracts. A backlog larger than 100 drains over later events. The five-minute cadence is not an exact-midnight guarantee.

## Local verification

Use a disposable local Supabase stack. Dispatcher tests and scheduled smoke use synthetic future timestamps and could otherwise process unrelated future contracts. Both require an empty contract database; the tests require INVOICE_TEST_DISPOSABLE=1 and scheduled smoke requires INVOICE_SMOKE_DISPOSABLE=1. Never set these merely to bypass a failed preflight. Preserve retained local auth/public data in an ignored backup before resetting, then restore it after verification, or use a separate disposable stack.

Required process variables are SUPABASE_URL, SUPABASE_KEY (local anon key), SUPABASE_SERVICE_ROLE_KEY, SMOKE_EMAIL and SMOKE_PASSWORD. Contract smoke also requires SMOKE_SECOND_EMAIL and SMOKE_SECOND_PASSWORD. Read keys privately from local Supabase status; do not paste values into chat, logs, or tracked files. All mutation suites reject hosted targets.

Run in this order:

1. Apply the additive migrations to an empty disposable stack with npx supabase db reset --local.
2. Provision the two confirmed local fixtures with scripts/seed-local-smoke.mjs.
3. Run npm run test:invoices with INVOICE_TEST_DISPOSABLE=1, then npm run test:contracts.
4. Stop existing previews before npm run build on Windows; open dist/client handles can prevent cleanup.
5. Run npm run smoke:invoices with INVOICE_SMOKE_DISPOSABLE=1. This loads the actual built dist/server/wrangler.json through the installed Wrangler createTestHarness API on an ephemeral loopback port. Test-only secret overrides stay in memory. It verifies checkout stack URL/keys/project, the actual Worker environment, and a local SSR employee identity, then dispatches three real scheduled events with explicit trusted timestamps. It checks original-date backfill, no early future invoice, exact snapshots, and stable IDs on retry/no recurrence. It closes its Worker harness and deletes only its tracked fixtures. Inspect failures before rerunning.
6. Run the ordinary preview using its public-only local runtime file; run npm run smoke and npm run smoke:contracts.
7. Run npx astro check and npm run lint. CI runs these suites against a disposable stack; local success does not establish a successful hosted CI run.

The ordinary preview must not receive the service-role key. Scheduled smoke uses a separate, temporary Worker runtime with that key held only in memory. Wrangler does not fire local cron events automatically. This installed version’s CLI --test-scheduled middleware does not preserve a supplied synthetic time, so the smoke uses the supported WorkerHandle.scheduled({ scheduledTime: new Date(...), cron }) API instead. There is no application HTTP scheduler endpoint. The named preview environment explicitly has no cron triggers; keep preview builds/deployments on that environment.

## Manual scheduled-event check

Use the same verified empty disposable stack as the automated run; retain local manual data in a backup or use a separate stack. With the required local variables loaded privately and INVOICE_SMOKE_DISPOSABLE=1, run npm run smoke:invoices and observe the printed results. Do not run this global synthetic-date check against retained manual records.

The smoke itself invokes the actual built handler through WorkerHandle.scheduled, first before the future contract start, then on the due date, then again later. Confirm the output reports original-date historical backfill, no early invoice, future first-invoice creation, exact amount/customer/status snapshots, and unchanged IDs after the later retry. The fixtures and runtime are removed at the end. Review the rollout/rollback sections below and confirm the observed checks before marking manual Progress complete.

## Hosted migration preflight

Production migration, secret provisioning, cron activation, deployment, and hosted mutation testing require separate explicit authorization. Nothing in the local verification commands deploys the application.

Before an authorized release, confirm the intended dedicated Supabase project and Cloudflare Worker/account, inspect the exact pending migration list, and capture a provider-supported backup and counts of contracts/invoices. Apply the contract, invoice, and dispatch migrations in order before publishing the Worker that uses them. Do not run a reset on hosted data and do not edit already-applied migrations. The dispatch migration adds an index and function only; it does not run an unbounded backfill. Assess index build/lock time on production volume before applying it.

Record the count of already-due contracts missing their original first invoice, the expected backlog, and the number of ticks required at 100 per event. Include existing S-01 contracts deliberately. Validate first-period due dates and snapshot amounts on an authorized sample after activation.

## Scheduler activation and credentials

The custom src/worker.ts preserves the installed Astro fetch handler and adds a scheduled handler. The configured production cron is */5 * * * * in UTC. Its trusted event timestamp is sent to the service-role-only database RPC, which independently derives the Europe/Warsaw billing date. No public request accepts a caller-supplied scheduler timestamp or privileged key.

Provision SUPABASE_SERVICE_ROLE_KEY as a Cloudflare secret only during the separately authorized release; never put it in Wrangler vars, source control, client code, regular local preview files, or browser-exposed Astro environment definitions. Its use is confined to the scheduled RPC path within this Worker; normal application requests continue using SUPABASE_URL and the anon SUPABASE_KEY with employee sessions. The service-role key is broadly privileged at the provider, so restrict account access and rotate it after exposure. Missing scheduler URL/key, failed RPC, and malformed result fail closed; logs emit only billing date/inserted count or a fixed failure marker.

Publishing a Worker containing triggers can activate cron. Coordinate migration, secret provisioning and publication as one authorized release; do not publish a half-configured scheduler. The named preview environment contains no cron triggers; never publish a preview using the production environment. Verify the production trigger and secret binding in the intended account after publication, and observe first_invoice_batch / first_invoice_batch_failed aggregate logs. Do not log customer fields, full provider responses or credentials.

## Limits and evidence

The RPC clamps requested batch size to 1–100 and one call runs per event. Its transaction prevents partial batch persistence. Tests cover concurrent/repeated batches, batch draining, original dates, exact numeric snapshots, access denial, Warsaw midnight and both DST transitions. The actual built-event smoke prints the measured local three-event wall time. Record that value with the release evidence; it is not Worker CPU time, production latency, or evidence of Free-tier headroom. Inspect Cloudflare CPU/request and Supabase database metrics under an authorized representative workload before making capacity claims.

## Data-preserving rollback

Disable the production cron trigger first and confirm no new invocations are starting. Allow in-flight database transactions to finish; disable further scheduler execution before rolling the application back. Retain invoices, contract records, uniqueness constraints, and migrations. Do not delete generated invoice snapshots, rerun backfill as a rollback, or drop tables/functions merely to return to the older UI. An older application may hide invoice details while the records remain intact.

If a snapshot defect is discovered, stop scheduling, preserve evidence and affected IDs, and plan a separately authorized correction. Do not overwrite retained invoices silently. Re-enable scheduling only after the corrected migration/application and credential bindings have been reviewed and verified. Retrying first-only generation is safe against duplicate first periods, but does not repair wrong existing snapshots.

## Recorded local evidence — 2026-11-11

- Fresh local reset applied all three migrations. Invoice tests passed 19/19; contract tests passed 31/31.
- The actual built scheduled handler passed 7/7 smoke checks: historical first-period backfill, no early future invoice, due-date creation, exact snapshots, and unchanged IDs after retry without recurring periods. Three events took 43 ms wall time locally.
- Ordinary preview authentication passed 14 checks; contract/invoice smoke passed 42 checks. Build passed. Astro diagnostics reported zero errors and two SSR deprecation hints. Lint passed with two warnings for the required aggregate scheduler log calls.
- The deliberate-break check changed the scheduler timezone to UTC: two assertions failed. The staged source was restored, and all four scheduler unit tests passed again.
- Hosted CI, production migrations, secrets, cron activation, deployment, and production capacity remain unverified. Manual confirmation is tracked separately in plan.md.
