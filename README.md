# 10Devs insurance CRM

A shared employee CRM for insurance contracts and saved invoice snapshots. Employees can create/amend contracts, edit unapproved invoices, approve them and cancel approved invoices into linked replacements. Eligible unapproved invoices outside replacement chains support reversible logical deletion and deliberate restoration. Deleted rows retain their period reservation; financial history and future billing are preserved.

See the [Builder submission pack](context/deployment/builder-submission-pack.md) for the reviewer journey and saved evidence.

## Runtime and access

- Astro 7 SSR, React 19, TypeScript 6 and Tailwind CSS 4.
- Supabase PostgreSQL/Auth: email/password login, closed public signup and confirmed employee accounts.
- Cloudflare Workers through the Astro adapter and custom [Worker entry](src/worker.ts). It preserves private CRM headers and handles scheduled invoice generation; do not replace it with a generic entrypoint.
- Employees intentionally share CRM records. Trusted `app_metadata.crm_role=administrator` grants provisioning; user-editable metadata does not grant authority.

The [historical deployment guide](context/deployment/deployment-guide.md) and [status](context/deployment/deploy-status.md) describe an earlier auth-only publication, not proof that the current CRM revision is deployed.

## Local reviewer setup

These are instructions for a later authorized setup, not commands executed while preparing this documentation. Use synthetic data and a dedicated fresh local backend. Never reset retained data or apply these steps to a hosted target without separate authorization.

Prerequisites: Node.js 22.14.0 from [.nvmrc](.nvmrc), npm and Docker Desktop. In PowerShell, use `npm.cmd`/`npx.cmd` if execution policy blocks the ordinary names.

1. Clone the actual repository and install locked dependencies:

   ```sh
   git clone https://github.com/DawidWieckowski/10Devs.git
   cd 10Devs
   npm ci
   ```

2. Inspect [supabase/config.toml](supabase/config.toml) before startup. Its project ID is `10x-astro-starter`; API/database/Studio ports are 54321/54322/54323. Stop if that project or those bindings belong to retained work. Have the operator provide a separately owned backend instead of reusing, stopping or resetting the occupant. The repository is already initialized; do not run `supabase init` again.

3. Only for the verified fresh local target, start the stack and apply pending migrations:

   ```sh
   npx supabase start
   npx supabase migration up --local
   ```

   [Repository migrations](supabase/migrations) define contracts, typed history, invoice scheduling, approval/replacement and deletion/restore. Apply them in filename order and verify completion before CRM use; a running Auth service alone is insufficient. No `db reset` is needed for this procedure. Existing databases require an operator-reviewed migration plan.

4. Copy the placeholders, then configure the selected local backend privately:

   ```sh
   cp .env.example .env
   cp .env.example .dev.vars
   ```

   Replace the `###` placeholders before starting. Keep environment files ignored and out of screenshots. Example values below are placeholders only:

   ```dotenv
   SUPABASE_URL=http://127.0.0.1:54321
   SUPABASE_KEY=<local-anon-key>
   SUPABASE_SERVICE_ROLE_KEY=<local-service-role-key-if-authorized>
   PUBLIC_SENTRY_DSN=
   ```

   Supabase bindings are consumed server-side. The service-role key is server-only and supports authorized administrator provisioning/scheduled jobs, never browser code; leave it blank when that capability is not configured. `PUBLIC_SENTRY_*` settings are intentionally public when configured; leave telemetry DSNs blank for local reviewer/testing work. Never copy production environment files into a review checkout.

5. An authorized operator supplies a confirmed synthetic employee account through a private channel. Public registration stays disabled. Administrators can create employees at `/employees`; missing service-role configuration leaves provisioning unavailable rather than granting access.

   For the first administrator, the operator verifies an existing confirmed account, then may use `npm run associate:administrator -- <confirmed-user-uuid>` with the correct protected local operator environment. It creates no account, accepts no password and changes only trusted administrator metadata. This is not ordinary reviewer login. No credentials belong in this README or submission pack.

6. Start the existing development command:

   ```sh
   npm run dev
   ```

   Open `http://localhost:4321/auth/signin`, sign in and follow the [reviewer journey](context/deployment/builder-submission-pack.md#reviewer-journey). To stop this dedicated local stack later, use `npx supabase stop` from its owning checkout only after confirming ownership.

## Route protection

`/auth/signin` accepts existing email/password accounts; `/auth/signup` redirects to sign-in. [Middleware](src/middleware.ts) retrieves the current Auth user and calls `protectedCrmPath`/`anonymousCrmResponse` from [contracts/http.ts](src/lib/contracts/http.ts). Those helpers protect CRM pages/APIs; there is no `PROTECTED_ROUTES` array. API handlers and database RLS/RPC checks also enforce the shared employee/admin model.

## Commands and test safety

| Command                                            | Purpose / boundary                                                                                                                         |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `npm run dev`                                      | Local development on the Cloudflare runtime                                                                                                |
| `npm run build` / `npm run preview`                | Build / preview the production artifact locally                                                                                            |
| `npm run lint`                                     | Typed ESLint and dashboard UI contract check                                                                                               |
| `npx astro check`                                  | Astro/TypeScript diagnostics                                                                                                               |
| `npm run test:invoices` / `npm run test:contracts` | Persistence suites; guarded disposable bindings and synthetic fixtures required                                                            |
| `npm run smoke:invoice-replacements`               | Built Worker checks; owned labelled disposable backend required                                                                            |
| `npx playwright test`                              | Builds its own preview and uses owned disposable accounts/fixtures                                                                         |
| `npm run smoke:anonymous` / `npm run smoke`        | Anonymous / existing-account auth smoke against the explicitly selected app; full auth requires private `SMOKE_EMAIL` and `SMOKE_PASSWORD` |

Routine reviewer development setup is separate from the [guarded test-stack lifecycle](context/foundation/test-stack.md). Never point mutation suites at a normal retained development database. The helper `tests/e2e/local-stack.mjs` requires session ownership, free bindings, a new labelled stack and ignored generated `.env.e2e`; teardown asserts cleanup. Keep Sentry DSNs blank/fake.

Current E2E setup creates four accounts, including a separate deletion session; the infrastructure record's older three-account wording is historical. The [invoice execution record](context/changes/invoice-deletion/execution.md) documents the issuer/buffer adaptations used for saved runs. These results do not claim every host's unprepared test environment works unchanged.

## CI and delivery

[GitHub Actions](.github/workflows/ci.yml) targets `main`. The `ci` job installs locked dependencies, syncs Astro types, lints, checks and builds. The `smoke` job uses disposable local Supabase for migrations, persistence, built scheduling/correction/approval and preview/auth/contract checks. Its reset is confined to the fresh CI stack, not retained local data. The workflow does not deploy. Saved local Playwright/replacement-smoke results are separate from CI coverage. Build bindings use configured workflow secrets; no values are documented here.

Publication, repository access changes, hosted migrations, deployment and production monitoring changes need separate authorization. A public URL is optional under the bundled Builder rubric; the reviewer still needs a chosen access/delivery route and source-linked evidence. Production Sentry delivery remains unverified.

## License

MIT
