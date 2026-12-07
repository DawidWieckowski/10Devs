<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Administrator provisions employees

- **Plan:** ../plan.md
- **Scope:** Full plan, all three phases implemented and verified
- **Reviewed phases:** 1, 2, 3
- **Date:** 2026-12-07
- **Verdict:** APPROVED
- **Findings:** 0 unresolved critical, 0 unresolved warnings, 0 observations; both historical findings resolved
- **Method:** Serial self-review of code, plan drift, actual tests and browser evidence. Runtime subagents are prohibited. Native independent review requires an open PR, while publishing is prohibited; no independent approval is claimed.
- **Base:** `52ec7b5`
- **Implementation commits:** `b70b238`, `13bf74c`, `034f031`; this final pass adds verification metadata only.

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | PASS    |
| Scope Discipline    | PASS    |
| Safety & Quality    | PASS    |
| Architecture        | PASS    |
| Pattern Consistency | PASS    |
| Success Criteria    | PASS    |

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

### F2 — Genuine mobile viewport verification required restoration

- **Severity:** WARNING
- **Impact:** LOW — requires a supported viewport setup step
- **Dimension:** Success Criteria
- **Location:** Plan Progress 3.4 and 3.5
- **Detail:** The environment restarted during verification. The old user-configured 390x844 tab disappeared; the new session tab t1 is 1920x1080 according to screenshot metadata. Desktop checks pass, but desktop screenshots cannot prove mobile behavior.
- **Fix:** In the already-open session DevTools, enable the device toolbar, select Responsive and set width 390 and height 844. Then run the planned form, keyboard, feedback, long-identifier and overflow checks through supported session browser commands.
- **Decision:** RESOLVED. The human restored genuine Responsive 390x844 on session tab t1. Supported screenshots are 509x1101 at display scale and were visually inspected. Actual mobile login, navigation, keyboard focus, validation, password clearing, creation, duplicate feedback, employee login/shared access and forbidden view all passed. Long email wrapping and identical before/after right-scroll screenshots confirm no horizontal overflow in the account-access view. No private CDP/runtime, CSS-only imitation or denied native-app control was used.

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
| Mobile UI                                          | PASS: human-confirmed Responsive 390x844, supported 509x1101 scaled screenshots visually inspected. Administrator and newly created employee mobile workflows passed; details below.                                                                                                                                                 |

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

## Final mobile verification and review closure

The human explicitly restored Responsive 390x844 after the environment restart. The session tab and viewport were preserved throughout this run. Supported screenshots `mobile-ready.png`, `mobile-form-focus.png`, `mobile-employee-forbidden.png` and `mobile-employee-right.png` live in the session temporary S-08 directory, not in the repository. All are 509x1101 at the current display scale. The sign-in, administrator form and long-email forbidden view were visually inspected.

Actual observed mobile flow:

1. Administrator signed in with the private fixture credentials using focused Space. Dashboard, Contracts and Employees navigation succeeded with supported focus and Enter after refreshing browser tab focus. One pointer input returned transport error os10060; actual URL was inspected before further action, and a supported separate-tab focus recovery restored input without changing the mobile viewport. This was an observation transport issue, not an application failure.
2. Navigation keyboard focus was visibly outlined. The administrator form and wrapped navigation fit the mobile screenshot, including Sign out.
3. Invalid email submission displayed the server field error. The password had been supplied, and supported `get value` then returned an empty string after validation.
4. A new employee with a long email containing a UUID was created through keyboard Space confirmation. The clean success URL was `/employees?created=1`; feedback contained no credentials.
5. Repeating creation displayed the duplicate message, retained email and cleared password; the password value was again explicitly verified empty.
6. The newly created employee signed in with the original initial password, navigated to the shared contract and approved invoice, had no Employees navigation link, and received the forbidden employee page on direct navigation to `/employees`.
7. The long email wrapped within the topbar. A supported right scroll of 2000 CSS pixels produced an identical screenshot: both SHA-256 values were `78C04AE4C9DCD05E53BA9CD7313FA13D0056BB432EE03A037BC89561A3582C96`. No horizontal page movement or clipping was observed in that account-access view.
8. The live origin's page-error list was empty. The pending/disabled transition was too brief to capture reliably; the implemented pending-disabled Button and repeated/concurrent submission safety are covered by source review and automated uniqueness checks. No artificial latency or unsupported browser control was introduced to claim a visual state.

The full phases 1–3 serial review was refreshed against unchanged production HEAD `034f031`, current plan/brief, production boundaries, unit tests (fresh 7/7), earlier current-source built smoke (six groups), regression evidence (73/73 invoice, 33/33 contract), build/type/lint evidence and the completed desktop/mobile observations. The only post-checkpoint changes are review/progress metadata, so unrelated passing suites were not repeated. Every requirement has concrete evidence above; no actionable finding remains. Verdict: **APPROVED**, serial self-review, with no independent approval claim.

The working preview is left on the administrator form at `http://127.0.0.1:49326/employees`, still in the genuine mobile tab. The live fixture process and session-labelled stack remain available for human inspection. No S-08 archive, roadmap completion, publication or hosted operation is authorized or performed.
