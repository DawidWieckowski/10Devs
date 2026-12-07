<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Administrator provisions employees

- **Plan:** ../plan.md
- **Scope:** Full implementation, including the incomplete verification phase
- **Reviewed phases:** 1, 2, 3
- **Date:** 2026-12-07
- **Verdict:** NEEDS ATTENTION
- **Findings:** 0 unresolved critical, 1 unresolved warning, 0 observations
- **Method:** Serial self-review of code, plan drift, actual tests and browser evidence. Runtime subagents are prohibited. Native independent review requires an open PR, while publishing is prohibited; no independent approval is claimed.
- **Base:** `52ec7b5`
- **Implementation commits:** `b70b238`, `13bf74c`, plus the verified Phase 3 concurrency fix and smoke/evidence checkpoint.

## Verdicts

| Dimension           | Verdict                                       |
| ------------------- | --------------------------------------------- |
| Plan Adherence      | PASS                                          |
| Scope Discipline    | PASS                                          |
| Safety & Quality    | PASS                                          |
| Architecture        | PASS                                          |
| Pattern Consistency | PASS                                          |
| Success Criteria    | WARNING — genuine mobile verification pending |

## Scope and drift

All planned production files exist and match their contracts. No schema migration, CRM data-policy change, web promotion endpoint, account listing or hosted write was added. The operator script verifies an explicit confirmed UUID and preserves unrelated app metadata. Authority reads only trusted app metadata from middleware's authenticated current user. The server secret is declared server-only; service client creation happens only after identity, role, Origin and input checks. Error state contains email and safe messages, never password or provider internals. Existing shared CRM behavior remains intact.

The only implementation adaptation is a bounded create-only retry for Auth 500 errors. Real concurrent inserts returned an unclassified 500 for the losing insert even though provider uniqueness held; an immediate serial create returned `email_exists`. One retry now yields a 409 conflict without invoking account update/reset. Persistent failure remains 503. This implements the planned duplicate/concurrency contract, rather than adding a domain rule.

## Findings

### F1 — Concurrent duplicate returned unavailable instead of conflict

- **Severity:** WARNING
- **Impact:** LOW — a narrow provider-boundary correction
- **Dimension:** Safety & Quality
- **Location:** `src/lib/employees/service.ts`
- **Detail:** Initial real smoke received 303 and 503 for concurrent creates; expected 303 and 409. A direct disposable provider probe confirmed the losing request returned HTTP 500 without a duplicate code, while serial repetition returned `email_exists`.
- **Fix:** Retry createUser at most once for server errors, preserving the fixed employee attributes. Never call updateUser or reset credentials.
- **Decision:** FIXED. Current rebuilt smoke passes; existing passwords and administrator/employee roles remain unchanged. Optional provider error status is handled with a zero fallback; Astro check passes.

### F2 — Genuine mobile viewport verification remains incomplete

- **Severity:** WARNING
- **Impact:** LOW — requires a supported viewport setup step
- **Dimension:** Success Criteria
- **Location:** Plan Progress 3.4 and 3.5
- **Detail:** The environment restarted during verification. The old user-configured 390x844 tab disappeared; the new session tab t1 is 1920x1080 according to screenshot metadata. Desktop checks pass, but desktop screenshots cannot prove mobile behavior.
- **Fix:** In the already-open session DevTools, enable the device toolbar, select Responsive and set width 390 and height 844. Then run the planned form, keyboard, feedback, long-identifier and overflow checks through supported session browser commands.
- **Decision:** PENDING. No private CDP/runtime, CSS-only imitation or denied native-app control is used. Progress 3.4 and 3.5 remain unchecked.

## Requirement-to-evidence mapping

| Requirement                                        | Actual evidence                                                                                                                                                                                                                                                                                                                      |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| FR-001 email/password login and shared CRM         | Real smoke signs in administrator, existing employee and newly provisioned employee using Supabase cookies. Administrator creates a contract and approves its invoice; all three read the same records. Desktop browser independently signs in the newly UI-created employee and opens the shared contract and approved invoice.     |
| FR-001 unauthenticated boundary                    | Built smoke verifies 401 for employee page and POST; existing CRM regression suites retain authentication coverage.                                                                                                                                                                                                                  |
| FR-011 administrator creates employees             | Built smoke creates a confirmed account with fixed employee metadata; desktop form creates another account and its login succeeds.                                                                                                                                                                                                   |
| FR-011 administrator retains employee capabilities | Administrator's real HTTP contract creation and invoice approval pass; shared readers see identical records. No CRM policy was changed.                                                                                                                                                                                              |
| Secure first administrator                         | Operator association rejects malformed UUID and unconfirmed account; confirmed UUID association preserves unrelated app metadata. No hardcoded privileged identity or password.                                                                                                                                                      |
| Employee denial and spoofing                       | Built smoke denies employee page/POST, then performs real user-metadata and direct app-metadata update attempts; trusted role remains unchanged and POST is still 403. Desktop employee has no Employees link and direct route shows forbidden view.                                                                                 |
| Revocation                                         | Remove trusted administrator role through disposable Auth Admin; the old cookie still receives 403 on the next page and POST. Restoring through operator tooling restores access.                                                                                                                                                    |
| Invalid/missing/duplicate input and CSRF           | Seven unit tests cover malformed bodies, absent/foreign Origin, invalid email/password, duplicate fields and role injection. Built smoke independently rejects those input classes before account creation.                                                                                                                          |
| Duplicate/concurrent safety                        | Real concurrent statuses are 303/409; repeated create with a different password stays 409, old password still signs in and attempted replacement password fails. Existing administrator duplicate retains administrator role and original login.                                                                                     |
| Missing service credential                         | Built second worker without service secret returns safe 503 for otherwise authorized input.                                                                                                                                                                                                                                          |
| Public signup closed                               | Application signup POST is 403; direct disposable Supabase signup returns `signup_disabled` after correcting disposable Auth configuration. Committed `supabase/config.toml` already disables signup. No hosted configuration was inspected or changed.                                                                              |
| Credential boundary                                | Every smoke response/body/header and all built client files are scanned for the private fixture passwords and service key. UI success URL/feedback contain no credentials; server validation does not retain password.                                                                                                               |
| Desktop UI                                         | Actual 1920x1080 session browser: login, Contracts→Employees, empty-form errors, keyboard Space confirmation, success, duplicate feedback, signout, new employee login/shared records and direct forbidden view. `desktop-form.png` inspected visually in session temporary storage. Page-error list is empty for live origin 49326. |
| Mobile UI                                          | Pending genuine 390x844 setup and checks; no pass claimed.                                                                                                                                                                                                                                                                           |

## Automated gate evidence

- `npm.cmd run test:employees:unit`: 7/7 pass.
- `npm.cmd run test:invoices`: 73/73 pass on the isolated employee-s08 database after applying committed migrations.
- `npm.cmd run test:contracts`: 33/33 pass on that isolated database.
- `npm.cmd run smoke:employees`: six real-auth groups pass on the retained live fixture at `http://127.0.0.1:49326` and independently on the current rebuilt source using separate employee-s08-review resources, API 58321.
- `npm.cmd run build -- --outDir <temporary build directory>`: pass, including the current source with optional-status handling.
- `npx.cmd astro check`: 0 errors, 0 warnings, six hints (five existing deprecation hints and one matching SSR test-harness hint).
- `npm.cmd run lint`: 0 errors, six existing warnings; dashboard contract check has zero matches.
- Authority deliberate break: both authority tests failed; exact staged file restored and 2/2 passed.
- HTTP role-guard deliberate break: denied request became 303 instead of 403; restored and 7/7 passed.
- Real smoke deliberate break: changed fixed employee role to administrator in unstaged source, built a separate temporary artifact, and observed the employee-role assertion fail. Exact staged production source restored unconditionally. Broken artifact is not used by the live preview.

## Environment and limitations

Docker Desktop and the browser reset during the run; the exit cause outside this session is unknown. All prior test containers stopped and tmpfs databases lost contents. Only session-owned employee-s08 services were restarted and reinitialized. Auth initially raced database readiness and was restarted after the database became healthy. Initial inherited disposable Auth environment had signup enabled despite committed config; only that disposable Auth container was recreated with signup disabled. Neither issue is represented as a product defect or hosted-configuration claim.

All new containers and networks carry this session's ownership label. Retained stacks and the immutable S-07 archive are untouched. S-07's old preview resources were left alone after the environment restart. The worker roadmap remains absent; main's pre-existing untracked roadmap was not edited, staged or copied. S-07 reconciliation is still unapplied. No publication or archive was performed.
