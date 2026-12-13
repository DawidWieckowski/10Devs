# Test stack

## E2E

<!-- Written by /10x-e2e-setup. Re-run it to change this section; other skills only read it. -->

- runner: Playwright Test, @playwright/test 1.66.0
- config: playwright.config.ts
- single-spec command: npx playwright test tests/e2e/seed.spec.ts
- full-suite command: npx playwright test
- base URL: http://localhost:4321
- port: 4321 (Astro documented preview default; override with E2E_PORT in .env.e2e)
- web server command: npm run build && node tests/e2e/prepare-preview.mjs && npm run preview -- --host localhost --port <E2E_PORT or 4321>; reuseExistingServer is false locally and in CI to prevent stale-build reuse
- auth setup project: setup (tests/e2e/auth.setup.ts), real UI login; global setup generates three unique confirmed local accounts per run. E2E_USERNAME / E2E_PASSWORD are set in-process for the primary account, never tracked. Other account credentials remain in ignored playwright/.auth/accounts.json.
- storageState: playwright/.auth/user.json, second.json and replacement.json (gitignored; regenerated each run and removed by global teardown)
- seed: tests/e2e/seed.spec.ts — protects copy-draft-ui, the approved worker-only rendered draft lifecycle and scope scenario
- browser CLI: npx -y @playwright/cli (verified 0.1.26), --help fallback for integration; the command skill remains available on the original worker branch; live inspection uses the Orchestrator Browser panel under the task's explicit browser requirement
- updated: 2026-12-13

### Local prerequisites and lifecycle

Use the isolated checkout. Node 24.22.0 was used locally; the existing CI uses Node 22. Install locked dependencies with `npm ci`, then `npx playwright install chromium`. Docker Desktop must be running. Do not copy main's environment files or use its retained Supabase stack.

With `AO_SESSION_ID` set by this session, run `node tests/e2e/local-stack.mjs` once. It creates a new network and four labelled disposable containers, generates synthetic local JWT credentials, applies repository migrations to the new empty database, and writes only ignored `.env.e2e`; `prepare-preview.mjs` then writes public-only bindings into generated `dist/server/.dev.vars`, preserving root `.env` and `.dev.vars`. It refuses name collisions rather than resetting an existing stack. Gateway port 55341 binds only to 127.0.0.1; occupied ports cause startup failure. No mail service is configured, public signup is disabled, and only confirmed synthetic accounts are created through the local Auth Admin API.

The helper uses cached Supabase images: postgres 17.6.1.167, gotrue v2.196.0, postgrest v16.2, kong 2.8.1. The test target guard verifies container session labels, running state and exact gateway port binding before account/data writes. Per-test fixtures create unique records. Fixture teardown asserts deletion and absence; global teardown removes partial records and all per-run accounts. UI sign-out uses an account separate from replacement's saved session. No shared remote data is reset.

Run the single-spec or full-suite command from a cold app port. Playwright builds and owns preview; `ASTRO_PREVIEW_BACKGROUND=1` keeps Astro 7 foreground operation under the test runner. Zero retries, no skips. Trace and screenshot capture occur only on failure, under ignored `test-results/`.

After the final run, `node tests/e2e/local-stack.mjs stop` verifies ownership before removing the four containers and network. Project-specific rules live in `tests/e2e/quality-rules.md`; read them together with upstream skill rules. Re-running setup must preserve existing config, seed and this section when their recorded facts match; this file records completed infrastructure, not an instruction to rewrite it.
