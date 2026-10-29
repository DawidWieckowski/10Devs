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
