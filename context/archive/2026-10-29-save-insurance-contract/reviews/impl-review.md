<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Save Insurance Contract

- **Plan**: context/changes/save-insurance-contract/plan.md
- **Scope**: Full plan
- **Reviewed phases**: 1, 2, 3
- **Date**: 2026-10-30
- **Reviewed revision**: 497833b
- **Implementation range**: 568383c..497833b
- **Verdict**: APPROVED (after F1 triage)
- **Findings**: 0 critical, 1 warning fixed, 0 observations

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | PASS    |
| Scope Discipline    | PASS    |
| Safety & Quality    | PASS    |
| Architecture        | PASS    |
| Pattern Consistency | PASS    |
| Success Criteria    | PASS    |

## Findings

### F1 — Verify the application's database binding before mutation smoke

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality / Plan Adherence
- **Location**: scripts/smoke-contracts.mjs:111–120; local lookup at 126–131; cleanup at 210–213
- **Detail**: The test checks that its own BASE_URL and SUPABASE_URL are loopback addresses, but does not establish that the application behind BASE_URL uses that Supabase instance. A local application can retain hosted runtime bindings. If the supplied credentials also authenticate there, the first contract POST can create a hosted record before the subsequent local lookup fails; cleanup then targets only the separately configured local database. This falls short of phase 3's intended guarantee that mutation tests cannot write hosted CRM data. Current CI's explicit local variable file mitigates that CI path; it does not make the standalone command safe against a misconfigured local preview. The script also treats any sign-in 302 as success, although rejected login uses 302 too.
- **Evidence**: A read-only-in-effect local simulation used an in-memory loopback server returning the expected anonymous 401 and sign-in 302 responses. The server counted one POST /api/contracts and returned a synthetic detail URL; the smoke then failed its local database lookup. No record was stored by the fake server and no hosted endpoint was contacted. This confirms mutation happens before binding validation. The earlier Astro preview environment mismatch provides a concrete configuration failure shape, not evidence that a hosted write actually occurred.
- **Fix**: Before any contract mutation, verify the app session against the configured local Supabase issuer and known local fixture identity; fail closed on mismatch. Add a loopback fake-app regression requiring zero contract POSTs when the app cannot prove the expected local identity.
  - Strength: Detects the mismatch before writes and retains the existing two-employee smoke workflow.
  - Tradeoff: Requires a reliable app-session/project verification mechanism and an integration regression beyond URL validation.
  - Confidence: HIGH — independent safety review and local simulation agree on the control-flow gap.
  - Blind spot: No hosted mutation was attempted. The precise verification interface should be selected during the approved fix.
- **Decision**: FIXED — user approved the local-session preflight and exact change. Both employees authenticate directly against configured local Supabase through the existing SSR client; issuer and locally verified user UUID must match, and the app must accept each cookie session and render that UUID before any contract POST.

## Plan and scope evidence

Two independent read-only agents reviewed plan drift and safety/patterns. Phase 1 schema constraints, exact decimal handling, shared authenticated SELECT, creator-bound INSERT, prohibited ordinary UPDATE/DELETE, retry uniqueness, and bounded listing match the plan. Phase 2 routes, status codes, field retention, navigation, policy/reference display, and accessible error associations match intent. Phase 3 CI ordering, fixture setup, ordinary test coverage, and migration/rollback guidance are present; F1 concerns the strength of its mutation-safety guarantee.

The unscaled numeric constraints were explicitly approved after identifying PostgreSQL fixed-scale rounding. Draft recovery was explicitly requested and manually verified during phase 2. Supporting HTTP/draft helpers, types, lint scope, and test configuration are justified infrastructure, not unrelated scope expansion. No invoice generation, contract amendment/copy/delete, employee provisioning, customer/category management, or production deployment was introduced.

## Automated verification

Commands were deduplicated across phases, not omitted where repeated. Review verification ran against local Supabase and a freshly restarted production preview with a checked explicit local variable file. The application runtime file contained no service-role key.

| Criterion / command               | Result | Observed evidence                                                                                                                                                                                       |
| --------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| npx.cmd supabase db reset --local | PASS   | Migration applied without missing-seed errors; existing local auth/public data was backed up and restored. Restore required the local database owner role; backup removed after successful restoration. |
| npm.cmd run test:contracts        | PASS   | 30 passed, 0 failed, 0 skipped.                                                                                                                                                                         |
| npm.cmd run smoke                 | PASS   | 12 auth/access checks passed.                                                                                                                                                                           |
| npm.cmd run smoke:contracts       | PASS   | 30 two-employee contract smoke checks passed.                                                                                                                                                           |
| npm.cmd run lint                  | PASS   | Exit 0.                                                                                                                                                                                                 |
| npx.cmd astro check               | PASS   | 0 errors, 0 warnings, 0 hints.                                                                                                                                                                          |
| npm.cmd run build                 | PASS   | Cloudflare production build completed, exit 0.                                                                                                                                                          |
| CI workflow inspection            | PASS   | main branch; migration before fixtures; test suite before production preview; both smoke suites use the explicit variable-file preview.                                                                 |

Automatic approval review initially rejected rerunning mutation smoke because the then-running application's binding had not been independently established. The old preview was stopped, the local-only environment file was checked, a fresh preview was started with that exact file, and the harness target was compared with local Supabase status before the successful run. No rejection was bypassed, and no production-side effect was authorized or performed.

## Manual verification evidence

All 13 Progress rows are complete and carry their phase commit SHAs. Manual rows 2.4–2.5 and 3.4–3.5 have explicit user confirmations in this conversation. They were not inferred solely from checkbox state: the user first reported refresh data loss, verified its correction, then separately confirmed two-employee access and guide review. The verification guide records the same evidence. No additional manual confirmation is claimed by this review.

## Limits

GitHub-hosted CI, hosted schema compatibility, migration, and deployment were not verified. Browser draft recovery was exercised during implementation, but those browser probes are not a persisted CI browser suite. Existing unrelated toolkit, AGENTS.md, and roadmap changes were excluded from the reviewed implementation range. No recurring lessons register exists.

## F1 triage verification — 2026-10-30

The fake-app regression was written first and failed against the original smoke tool. After the fix it passes with an authenticated preflight request and zero contract writes. `npm.cmd run test:contracts` passed 31 tests with no failures/skips; `npm.cmd run smoke:contracts` passed 30 checks against the verified local preview; `npm.cmd run lint` passed after adding explicit Node timer imports to the regression. Application production code and schema were unchanged, so the previously successful type/build evidence remains applicable. The original app sign-in endpoint remains covered by the separate auth smoke.

F1 is resolved; no findings remain pending. The approved fix and review documents are included in the review-fix commit. This report preserves the original finding and reviewed phase coverage.
