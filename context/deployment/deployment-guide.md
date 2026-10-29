# First deployment: Cloudflare Workers Free

## Target and prerequisites

Deploy the existing Astro starter as Worker `10-devs` on a `workers.dev` URL. Supabase project: https://dqkngyrwwiairikhrgtk.supabase.co. No invoices, scheduler, migrations, paid services, or automatic production deployments are included.

The current adapter runs local development in workerd. Astro sessions are disabled because authentication uses Supabase cookies; image passthrough avoids a Cloudflare Images binding. No KV namespace is required. The sitemap integration is not activated until a canonical public site URL is known.

## Configure access

1. In the dedicated Supabase project's Authentication settings, disable new user signups. Create and confirm a test account through the dashboard. Do not reset existing users or expose their passwords.
2. Keep credentials outside source control. For local use create an ignored `.dev.vars` containing `SUPABASE_URL` and `SUPABASE_KEY`. Use the project's anon/public client key, never a service-role key.
3. Run `npm.cmd exec -- wrangler login`, then `npm.cmd exec -- wrangler whoami`. Select the intended account; check its plan is Workers Free. Do not enable billing or optional services.
4. Check for an existing Worker named `10-devs` in that account. Stop on a collision rather than overwriting it. Provision the new Worker's two secrets securely using the platform settings or Wrangler secret commands. Secret provisioning can create a Worker placeholder; inspect it before continuing and never confuse it with an unrelated existing deployment.

## Verify and publish

Run `npm.cmd run lint`, `npm.cmd exec -- astro check`, and `npm.cmd run build`. Inspect `npm.cmd exec -- wrangler deploy --dry-run`: only static assets should be bound; no Images, KV, database, queues, or cron are required.

Start `npm.cmd run dev` or production preview, set `BASE_URL` to its local address, then run `npm.cmd run smoke:anonymous`. This checks only anonymous access and closed registration. For full acceptance, set `SMOKE_EMAIL` and `SMOKE_PASSWORD` locally for an existing confirmed account and run `npm.cmd run smoke`. Missing credentials cause a failure, not a silent skip. The script does not create or delete users and omits response details from logs.

After full checks pass, publish with `npm.cmd exec -- wrangler deploy`. Record the exact URL and version in `context/deployment/deploy-status.md`. Set Supabase Site URL to the exact HTTPS URL. Run both anonymous and full smoke checks against that URL; inspect `npm.cmd exec -- wrangler tail 10-devs --format json` for runtime errors without logging credentials or user records.

## Recovery

On the first deployment there is no previous good version. If access or secret checks fail, disable the Worker's public workers.dev route in the dashboard until corrected. Do not delete the project or database. On later deployments use `npm.cmd exec -- wrangler rollback VERSION_ID` only after checking data compatibility; code rollback does not reverse database or authentication changes.

## CI account

The existing CI smoke job creates its disposable confirmed account only against its local Supabase stack. `scripts/seed-local-smoke.mjs` rejects hosted URLs; its admin credential is not a production application credential. The job does not publish production artifacts.
