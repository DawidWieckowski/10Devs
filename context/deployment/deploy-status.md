# Deployment execution status

Plan: `context/deployment/deploy-plan.md`.

## Outcome

Application preparation is complete. Production publication is pending manual configuration and authenticated acceptance checks. No hosted URL or production version exists from this run.

## Implemented

- Worker renamed to `10-devs`; Workers deployment target reconciled in the tech-stack hand-off.
- Public signup GET redirects to sign-in; signup POST always returns 403 without contacting Supabase, including malformed input.
- Signup links removed; sign-in explains that accounts are provisioned by an administrator.
- Existing-account smoke tests cover wrong-password rejection, session persistence, logout and protected access. Anonymous checks run separately and never claim authenticated coverage.
- CI provisions a disposable confirmed account only in its local Supabase stack. Hosted seeding is rejected before a network request.
- LF conventions established and source/config line endings normalized. Standard Node URL and AbortSignal globals declared for scripts without disabling lint rules.
- Unused Astro KV sessions and Cloudflare Images binding disabled. Supabase cookie authentication remains enabled. Unconfigured sitemap integration removed from Astro configuration.
- Deployment and recovery guide added at `context/deployment/deployment-guide.md`; local credential-file ignore patterns expanded.

## Verification evidence

- Regression RED: before application changes, anonymous smoke reported four expected failures for signup links, signup page and signup API.
- Regression GREEN: all five anonymous checks pass on both local development and the production preview artifact.
- `npm.cmd run lint`: exit 0 after implementation.
- `npm.cmd exec -- astro check`: exit 0; 30 files, zero errors, warnings and hints.
- `npm.cmd run build`: exit 0.
- `npm.cmd exec -- wrangler deploy --dry-run`: exit 0; only ASSETS binding; approximately 449 KiB compressed upload, no KV or Images provisioned.
- `npm.cmd audit --json`: zero critical, high, moderate or low vulnerabilities in the current lockfile. No dependency upgrades were performed for this plan.
- Node syntax checks pass for both smoke scripts. Hosted-URL rejection by the local seed script was exercised successfully.
- Fresh-context read-only review found no actionable code defects in the changed scope; hosted configuration and full auth remain unverified.
- Full authenticated smoke did not run: missing SMOKE_EMAIL and SMOKE_PASSWORD. SUPABASE_URL and SUPABASE_KEY are also not configured in the local .dev.vars file. This is a blocking prerequisite, not a passing auth check.
- GitHub Actions/local Docker Supabase job was not executed; its full integration outcome remains unverified.

## Cloudflare account checks

- Wrangler OAuth login completed; exactly one account was returned.
- API listing confirmed no pre-existing Worker named `10-devs` at check time; repeat before any write.
- Account workers.dev subdomain lookup returned HTTP 404: initial subdomain setup is required in the dashboard.
- Subscription lookup returned HTTP 403 with the OAuth permissions; Workers Free must be confirmed in the dashboard. No paid subscription was activated.
- Installed tool versions: Astro 7.3.2, @astrojs/cloudflare 14.3.1, Wrangler 4.151.1. The historical infrastructure report listed an older Wrangler; actual installed CLI was used for checks.

## Manual prerequisites and resume

1. In Cloudflare Workers & Pages, configure an account workers.dev subdomain and confirm Workers Free. Do not activate paid services.
2. In the dedicated Supabase project, disable public signups and create/confirm a test account through the dashboard. This hosted setting has not been changed or verified by the agent.
3. Populate ignored `.dev.vars` with SUPABASE_URL, SUPABASE_KEY (anon/public, never service_role), SMOKE_EMAIL and SMOKE_PASSWORD. Do not send values through chat. Upload only SUPABASE_URL and SUPABASE_KEY as application secrets; test credentials must not become production bindings.
4. Restart local preview after credential configuration. Run `node --env-file=.dev.vars scripts/smoke.mjs` with BASE_URL pointing to the preview; resolve failures before publishing.
5. Recheck Worker-name collision, securely configure production app secrets, publish the verified artifact and set Supabase Site URL to the actual HTTPS workers.dev URL.
6. Record actual URL/version here, run hosted anonymous and full authenticated checks, and inspect runtime logs before marking the deployment complete.

## Rulings and limitations

- This directory has no Git repository. Work stayed in the existing workspace; no Git initialization, branches or commits were created.
- Signup redirect uses an APIRoute GET endpoint rather than top-level return in an Astro component because the latter reproducibly crashed the installed typescript-eslint rule. Observable redirect behavior is unchanged from the plan.
- Production mutations, database migrations, scheduler implementation and paid services were not performed.
- The first publication has no previous good version. If hosted verification fails, disable its public route through the dashboard; do not delete Supabase data. Later rollback uses a recorded version after checking data compatibility.

## Latest verification after local credential setup

- All four local configuration fields are populated; values were not printed.
- Fresh production build passed.
- Full production-preview smoke passed all 12 checks, including existing-account login, incorrect-password rejection, refresh, logout and closed application signup routes.
- Supabase Auth settings endpoint returned HTTP 200 with disable_signup=false. Provider-level public registration is still enabled; application-level HTTP 403 does not replace this control.
- Cloudflare Worker name remains free; account workers.dev subdomain lookup still returns HTTP 404.
- Publication remains pending provider signup closure, workers.dev setup and confirmation of Workers Free. No production secrets uploaded or Worker published.
- Earlier missing-credential notes above are historical and superseded by these results.

## Production publication and hosted verification

- URL: https://10-devs.ingart.workers.dev
- Cloudflare account: c756fc136669772b34715d6f8e16095e; account subdomain ingart.
- Worker: 10-devs.
- Published version: 1a707593-7733-4f07-b3e5-69eb11c97f4f.
- Supabase provider signup closure verified through Auth settings: HTTP 200, disable_signup=true.
- Worker name checked before creation: no collision. Only SUPABASE_URL and SUPABASE_KEY were uploaded as application secrets; no smoke credentials were uploaded.
- Production publication succeeded. Only ASSETS binding is configured; no KV, Images, cron, paid add-ons or database migrations were provisioned.
- Full hosted smoke passed all 12 checks with exit 0: public pages, closed signup, protected dashboard, invalid password, existing-account login, session refresh and logout.
- Runtime tail sampled three additional requests: outcomes ok, ok, ok; no tail error. This verifies this sample only, not future Free CPU headroom under load.
- workers.dev and preview URLs were enabled by Wrangler defaults; deployment reported this explicitly. Do not place production data or shared secrets in preview environments.
- Earlier missing-configuration and subdomain notes above are historical and superseded by this section.

### Remaining manual configuration

Set Supabase Authentication > URL Configuration > Site URL to https://10-devs.ingart.workers.dev and save. The agent has no Supabase Management API credential and did not change or verify this dashboard setting. Email/password login is already verified; URL configuration remains required for future authentication email/redirect flows.

No paid plan was activated by this run. Subscription inspection was not authorized by the OAuth token, so account billing-plan confirmation remains a dashboard responsibility.

### Recovery target

This is the first application publication, not an upgrade from a previous good application version. On a severe access/configuration issue, disable its workers.dev route in the Cloudflare dashboard until corrected. For future publications retain version 1a707593-7733-4f07-b3e5-69eb11c97f4f as this verified baseline; code rollback does not revert database or authentication settings.


## CRM release — 27 December 2026

This section supersedes the earlier starter-only deployment limitations. The historical notes above remain as an execution record.

### Released artifact and configuration

- Source revision: `410797a28126942bf14f6da7b30b9ead732984c5`; application source, migrations and dependencies were not changed for this deployment.
- Sign-in: https://10-devs.ingart.workers.dev/auth/signin. The root page retains the source starter homepage; it is not the CRM entry point.
- Worker `10-devs`, version `387c61d3-fd66-428b-a613-acf5e6ea03a7`, received 100% of traffic at 23:17:12 CET on 27 December 2026 (22:17:12 UTC).
- The built upload and provider version readback both retain the custom `fetch` and `scheduled` handlers. Private/no-store responses remain intact.
- Required secret binding names are `SUPABASE_URL`, `SUPABASE_KEY` and `SUPABASE_SERVICE_ROLE_KEY`. Values were supplied through normal provider tooling and were not committed or printed.
- Initial release explicitly disabled cron. After the acceptance checks and an independently read zero backlog, the provider accepted `*/5 * * * *`. Actual invocation verification is recorded separately below.
- Sentry is disabled with an empty public DSN. No synthetic Sentry events or source maps were uploaded. This release does not establish production Sentry delivery.
- Source-map upload is disabled. A version-specific preview URL returned HTTP 404; provider version metadata nevertheless reports `has_preview=true`, so that metadata flag is not claimed to be false.
- Supabase Auth Site URL was already the exact deployed HTTPS origin; no Auth URL change was needed. Provider signup remains closed. The existing user's authority was not changed; assigning a real administrator still requires an explicitly identified account.

### Recovery and migration gate

- Before production SQL, schema, managed schema, role settings and data were exported using the normal Supabase CLI into an access-restricted private temporary directory. They include the existing Auth account and are not repository files or public artifacts.
- Restricted backup exports are retained privately by the operator for recovery. No backup contents, access credentials or private locator are included in this repository receipt.
- A fresh owned PostgreSQL 17.6 recovery database, with no network or host ports, restored all four unmodified exports with stop-on-error. The original account's complete row matched the hosted pre-release digest without exposing the row or credential hashes. This proves this local recovery rehearsal, not a provider-managed PITR point or a production failover exercise.
- All six missing production migrations then passed on that owned recovery database. Production SQL was applied only after this gate. The approved normal CLI helper-role initialization is a database side effect; this process is not described as having performed zero database writes.
- Production ledger now contains all nine canonical versions. Newly applied versions: `20261111000300`, `20261111000400`, `20261129000100`, `20261203000100`, `20261206000100`, `20261223000100`.
- Immediately after migration, contracts, invoices, amendment history and lifecycle events remained empty, and the original Auth-user count remained one. Function ownership, security-definer settings and empty search paths were checked.
- No verified provider-managed restore point was available. Code rollback to the old starter version `1a707593-7733-4f07-b3e5-69eb11c97f4f` does not reverse database changes and would remove CRM access. Do not down-migrate or replace production data blindly; pause scheduling and use a separately reviewed, data-aware recovery procedure if needed.

### Verification and limitations

- Fresh isolated checkout: Astro sync passed; lint passed with six inherited warnings; Astro check reported zero errors/warnings and seven dependency deprecation hints; production build and Wrangler upload dry run passed. Node was 24.22 rather than CI's 22. Existing dependency advisory limitations remain; no dependencies were upgraded here.
- Actual hosted application acceptance passed 12 checks using dedicated, owned synthetic administrator/employee accounts and fixtures: anonymous private 401; real sign-in; contract creation/read and automatic first invoice; invoice correction; regeneration; approval attribution/protected deletion; amendment preserving the approved snapshot; replacement using that approved snapshot with predecessor/successor history; administrator employee provisioning; shared employee access and admin-only provisioning protection; deletion; restoration.
- Automated Chromium measured `innerWidth=390`, `innerHeight=844`, document width 390 and body width 390. At that genuine viewport it checked confirmation Back nonmutation, Enter/Space activation, deleted read-only state, history navigation, financial/contract snapshot equality and deliberate restoration. The saved synthetic screenshot was inspected. This is automated hosted Chromium evidence, not a physical-device or manual Browser-panel claim.
- Two earlier harness attempts failed on a wrong employee route and missing React hydration readiness. Both cleaned their owned data/accounts completely. The final harness uses the actual `/employees` route and the existing E2E suite's Astro hydration precondition; production source and assertions were not weakened.
- Before enabling cron, the independent backlog read was zero, with only the owned two-contract/three-invoice fixture set present. A deleted invoice was deliberately retained temporarily to verify reservation across a real scheduled tick; no time-shifted production dispatcher call was used.
- The original hosted Auth-user full-row digest still matched the verified pre-release recovery copy after acceptance.

### Scheduled receipt and closeout

- At 14:30:11 CET on 28 December 2026 (13:30:11 UTC), the real `*/5 * * * *` scheduled invocation completed with outcome `ok`, billing date `2026-12-28`, zero inserted invoices and no batch-failure signal. The deleted invoice's complete saved row was unchanged after this tick, proving reservation for this observed period; no future period was simulated.
- The first seven-minute monitor observed no event and was not a scheduler-failure proof. Its whole-buffer parser could conceal framing failures. The final bounded monitor used explicit object framing, counted errors and passed synthetic multiline/concatenated/chunked/escaped-string framing checks before interpretation. It received one real event with zero parse errors and zero non-JSON characters. Only safe aggregate fields were retained; raw tail payloads were not stored. The final monitor exited successfully and its owned child process tree stopped.
- An attempted monitor restart on 27 December was not executed because automatic approval review hit a usage limit, explicitly not a safety determination. The resumed observation followed the subsequent explicit human continuation; no blocked Phase 3 work was retried.
- After the observed tick, cleanup removed only registered synthetic account/contract UUIDs with ownership guards. Current global counts are informational, not deletion targets: contracts 0, invoices 0, amendment history 0, lifecycle events 0 and Auth users 1. Registered owned residue is zero. Since there are no contracts, current business backlog is zero.
- The original account still exists and its authority metadata matches the pre-release recovery copy. No historical account row was restored over current sign-in metadata. Real administrator assignment remains pending an explicitly identified account.
- Label-verified task recovery container and volume were removed; a successful Docker query confirmed zero remaining task-labelled containers/volumes and unchanged retained-container identities. Docker Desktop was started hidden for cleanup; retained substrate and the shared engine were not stopped or reset.
- Restricted backup exports remain privately retained by the operator. Temporary runtime key material and synthetic-account passwords were disposed. Normal CLI credential storage was neither inspected nor copied. Generated build and provider CLI cache files are working material, not tracked release changes.
- The full deterministic preservation comparison passed on 27 December for main HEAD/status/raw index/entries/flags, original runtime files, 32 archives, 14 protected Phase 3/Builder/research documents, prior artifacts and all prior refs. After the interrupted session, final file/index/runtime/document/artifact hashes matched those recorded verified digests, and critical main/research/Builder/paused refs were rechecked. The earlier in-memory full-ref baseline was unavailable, so a new final all-ref comparison is not claimed. The paused Phase 3 head remains `14bef80125c06c1ba1ef2b329fca8ce1a534665f`; its draft hash remains `f0b2107120568f134aca0b4f37ba5cb62e72dd77fab77863c52e388e89d18a1b`. Main remains `410797a28126942bf14f6da7b30b9ead732984c5` with an empty index.
- Two serial review passes checked deployment completeness against source/version/SQL/UI receipts, then privacy/ownership/cleanup/rollback and document scope. No unresolved material finding remains within this release scope. This is a serial self-review, not independent/native/provider approval; no PR was created. Production Sentry delivery, provider-managed PITR and a real administrator assignment are not claimed.
- Only this existing deployment document changed on `orchestrator/m3l4-e2e/final-crm-release`; the local receipt commit does not change the pinned production artifact. No Git push, repository visibility change, Support message, form submission, paid upgrade or Phase 3 execution was performed.


## Administrator association and provisioning verification — 28 December 2026

This later, separately authorized operation supersedes the pending real-administrator statements in the release closeout above. No new deployment or application change was needed.

- Normal authenticated inventory verified the exact deployed Supabase project and exactly one existing, confirmed account. Its identity is intentionally omitted. The existing operator association pattern merged only trusted `app_metadata.crm_role=administrator`; other app metadata, user metadata, confirmation and identities were preserved. Product authority was not placed in user metadata.
- No owner password/hash was read or changed, and no owner session or login link was minted. Owner browser login was not tested. Refreshing or signing out and back in may be necessary for an existing browser session.
- Seven deployed verification checks passed: owner role/metadata readback; anonymous employee page/API 401; administrator UI/API creation returning 303 with confirmed trusted employee authority; duplicate 409 preserving authority; employee original-password login/shared CRM plus employee page/API 403; duplicate-password rejection proving no credential overwrite; owner metadata/identities and complete business/history fingerprint preservation.
- Actual provisioning used only registered, dedicated synthetic administrator/employee accounts. Both were removed; owned residue was zero and final Auth inventory was one confirmed user. No unowned account or business record was deleted or forced to an older global count, and no historical owner row was restored.
- The first harness attempt used an incorrect heading locator and cleaned its one synthetic account before stopping. The corrected private harness used exact current source headings; it verified the already assigned owner role without repeating the metadata update. No application source or assertion requirement was changed.
- Local main/index/runtime, 32 archives, 14 protected sibling documents, prior artifacts, all prior refs and the paused Phase 3 draft/head matched that task's in-memory before/after baseline. Owned verification processes exited. No source files, commits, provider settings, deployments, Git publication, repository visibility or Sentry settings changed during that operation.

## Submission documentation update

The later Builder pack update is documentation-only. Deployment receipts are retained in local history, and the pack links saved verification rather than claiming fresh tests or CI. The application/source/configuration/migration/test tree remains identical to `410797a`; local documentation integration does not publish these commits or change the deployed artifact. Two serial documentation review passes checked evidence/chronology/linkage and privacy/scope; this is not independent/native approval.
