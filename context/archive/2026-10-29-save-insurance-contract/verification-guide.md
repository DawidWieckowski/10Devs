# Contract workflow verification and release guide

This guide covers `save-insurance-contract` (roadmap S-01). It does not authorize a hosted migration or deployment. S-01 saves contract records only; automatic invoices belong to S-02.

## Local prerequisites

Use Node/npm, Docker Desktop with its Linux engine running, and the repository Supabase CLI. PowerShell commands use `npm.cmd` and `npx.cmd` to avoid the npm.ps1 execution-policy restriction. Tests require a disposable loopback Supabase instance and a loopback application URL. Keep credentials in ignored local files; never paste keys or passwords into logs or change documents.

Required environment variables are `SUPABASE_URL`, `SUPABASE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `BASE_URL`, `SMOKE_EMAIL`, `SMOKE_PASSWORD`, `SMOKE_SECOND_EMAIL`, and `SMOKE_SECOND_PASSWORD`. The two account emails must differ. The service-role key is used only by fixture setup, local tests, and cleanup, never as an application runtime binding.

## Prepare a disposable local database

Start Docker, then run:

```powershell
npx.cmd supabase start -x studio,imgproxy,mailpit,edge-runtime,logflare,vector,realtime,storage-api,postgres-meta,supavisor
# Only for a fresh/disposable local database: this deletes its existing data.
npx.cmd supabase db reset --local
$contractLocal = npx.cmd supabase status -o json | ConvertFrom-Json
$env:SUPABASE_URL = $contractLocal.API_URL
$env:SUPABASE_KEY = $contractLocal.ANON_KEY
$env:SUPABASE_SERVICE_ROLE_KEY = $contractLocal.SERVICE_ROLE_KEY
$env:BASE_URL = 'http://127.0.0.1:4321'
```

Set the four smoke-account variables in your shell from an ignored local fixture file. `node scripts/seed-local-smoke.mjs` creates or updates those configured local accounts and confirms their emails; it rejects hosted URLs before provisioning. Do not use real employee accounts as disposable fixtures. The second account pair is optional for the historical auth-only smoke, but required by contract smoke.

For this implementation session, `.dev.vars.contract-local` contains both local fixture account pairs plus public runtime bindings. Load its values into the shell without echoing them. Do not replace the existing hosted `.dev.vars` file. Keep the service-role key out of runtime variable files.

## Automated checks

```powershell
node scripts/seed-local-smoke.mjs
npm.cmd run test:contracts
npm.cmd run lint
npx.cmd astro check
npm.cmd run build
```

Stop any preview before rebuilding on Windows; it may lock `dist/client`. To use an isolated production preview with the local configuration:

```powershell
npx.cmd wrangler dev --config dist/server/wrangler.json --env-file D:/Project/10Devs/.dev.vars.contract-local --port 4321 --log-level warn
```

Use the actual absolute workspace path if it differs. In a second shell with the local variables loaded, run:

```powershell
npm.cmd run smoke
npm.cmd run smoke:contracts
```

The persistence suite creates two temporary accounts and removes their records/accounts afterward. Contract smoke uses the two configured confirmed fixtures and deletes only its generated submission IDs. It preserves unrelated records. Contract smoke rejects non-loopback app/database URLs and verifies that the app accepts both locally issued, locally validated employee sessions before any contract write; auth-only smoke remains non-mutating and may be used separately against an authorized hosted service. A missing database/environment is a failed check, never an automatic skip.

CI runs on `main`, applies local migrations before fixture setup, runs the contract suite, builds, starts production preview, then runs auth and contract smoke. GitHub-hosted execution is separate evidence from equivalent local commands; do not claim a remote CI run unless its result was observed.

## Manual verification

1. Sign in as the first fixture employee. Create a recognizable contract and open its detail URL from the list.
2. Sign out; verify protected CRM pages return HTTP 401 and include a usable sign-in link.
3. Sign in as the second employee and reopen the same contract by URL and from the list. Check exact customer, category, description, cycle, dates, and PLN amount.
4. Confirm the workflow creates no automatic invoice. The current schema has no invoice table; smoke checks either that it remains absent or that an existing invoice count does not change.
5. Review this guide's hosted preflight and rollback instructions before approving phase 3. Refresh draft recovery, error retention, policy-number fallback, and keyboard usability were phase 2 checks; repeat them if a relevant change is made.

## Hosted migration preflight

Before any separately authorized release, verify the dedicated Supabase project identity and inspect its migration history, public schema, existing table/function names, grants, and RLS policies. The repository having no earlier CRM migration does not prove the hosted database is empty. If an incompatible `insurance_contracts` table, `contract_text_valid` function, or conflicting migration history exists, stop and reconcile it. Never reset the hosted project.

Confirm a recoverable database backup/export and inspect the additive migration `supabase/migrations/20261029000100_create_insurance_contracts.sql`. Verify its exact amount constraints, date limits, authenticated shared SELECT, creator-bound INSERT, and absence of ordinary UPDATE/DELETE access. Keep public registration disabled. Do not copy historical credentials from foundation documents.

Apply the reviewed additive migration through the authorized release process before publishing the application routes. Preserve existing auth users and unrelated data. Use only the public/anon key plus user cookies in the deployed app; the service-role key is not a deployment binding. Run non-mutating hosted access/auth checks after publication; do not point mutation smoke at production.

## Rollback

Roll back application routes to the previous known version first. Retain contract tables and saved business records; do not drop tables, delete customers, reset hosted data, or re-enable public signup. The additive schema can remain while application behavior is restored. If a schema correction is necessary, prepare a reviewed forward migration against the inspected state rather than editing an applied migration. A rollback to the starter restores its historical redirect behavior; explicitly assess the temporary access-response difference before that release.

## Verification record

- Phase 1: local reset passed, exact-money and RLS persistence checks passed; commit `7b3e1d3`.
- Phase 2: 25 contract tests, type check, lint, build, auth smoke, live HTTP probes, and browser refresh/save/discard/signout regression checks passed. The user confirmed manual checks; commit `4811a07`.
- Phase 3: 30 contract tests (including five hosted-target safety checks), 30 two-employee contract smoke checks, and 12 auth smoke checks passed locally. Type check and production build passed. The initial Astro preview environment mismatch was corrected by selecting Wrangler with an explicit local variable file; both smoke suites passed on that CI-equivalent path. Lint passed; the user confirmed the two-employee access and guide review checks. No hosted migration, deployment, or GitHub CI run has been performed in this change.
