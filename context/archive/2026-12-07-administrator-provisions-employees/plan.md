# Administrator provisions employees implementation plan

## Overview

Implement S-08, FR-001 and FR-011: administrators create employee accounts and keep shared CRM capabilities. Employees cannot provision accounts; public signup stays closed.

## Current State Analysis

The clean base is S-07 archive commit `52ec7b5`. Middleware authenticates with Supabase `getUser`; all authenticated accounts share CRM data. Public signup already returns 403 and Supabase disables signup. No administrative role or provisioning route exists. Server secrets use Astro's server-only environment schema. The worker has no roadmap file; authoritative main roadmap is a pre-existing untracked file and stays untouched. Its S-07 status remains stale, although S-07 is archived with 10/10 Progress.

## Desired End State

An operator associates an existing confirmed account with administrator authority by UUID using service-role tooling. The administrator signs in normally, opens Employees, and creates a confirmed employee account using an email and initial password. The new employee can sign in and use shared contracts/invoices. No web request can grant administrator authority. Validation, conflicts and temporary failures produce usable feedback without reflecting passwords or provider internals.

### Key Discoveries:

- `src/middleware.ts:1`: authenticated user comes from `auth.getUser`, not a submitted identity.
- `src/lib/supabase.ts:1`: existing request client uses server-only URL/anonymous key and cookie sessions.
- `src/pages/api/auth/signup.ts:1`: public registration is explicitly forbidden.
- `supabase/config.toml:169`: signup disabled; existing minimum password length is six.
- `src/lib/contracts/http.ts:63`: protected route detection and same-origin mutation pattern.
- `src/components/Topbar.astro:1`: responsive navigation supports long email addresses.

## What We're NOT Doing

No role-management UI, self-promotion, extra roles, account listing/deletion, invitation/email delivery, password recovery redesign, hosted writes, S-07 cleanup or archive. No privileged credential or source-recorded password is copied into artifacts or code.

## Implementation Approach

Use the Supabase-controlled `app_metadata.crm_role = administrator` claim returned by the authenticated `getUser` response. User-editable metadata is never authoritative. A server-only service client calls Auth Admin createUser with `email_confirm: true` and a fixed employee role; submitted role/metadata fields are rejected. The bootstrap script requires an explicit UUID of a confirmed account, reads protected environment credentials and preserves unrelated app metadata. It creates no account and accepts no password. Missing secrets fail closed.

POST requires an authenticated current administrator and exact same Origin before parsing or contacting the privileged service. Accept exactly one email and password field. Normalize email only; preserve password bytes. Apply existing six-character minimum and a bounded maximum, reject malformed/duplicate/unexpected fields. Never retain the password in response state. Provider uniqueness handles concurrent/repeated requests; conflict does not change existing credentials or role.

## Phase 1: Trusted authority and operator association

### Overview

Establish the smallest trusted authority contract without changing CRM data access.

### Changes Required:

#### 1. Authority and server configuration

**Files:** `src/lib/employees/authorization.ts` (new), `astro.config.mjs`, `.env.example`, `scripts/associate-administrator.mjs` (new), `README.md`.

**Intent:** Recognize only trusted app metadata and provide explicit operator association with no embedded credentials.

**Contract:** Administrator predicate accepts authenticated user data; environment adds optional server secret `SUPABASE_SERVICE_ROLE_KEY`; operator accepts one confirmed user UUID and never grants authority through browser routes. Documentation explains secure provisioning and local-only verification.

#### 2. Focused authority tests

**Files:** `tests/employees/authorization.test.ts` (new), `tsconfig.contract-tests.json`, `package.json`.

**Intent:** Protect trusted-role interpretation and test entrypoint.

**Contract:** `npm run test:employees:unit` compiles and runs employee unit tests, including user-metadata spoofing and missing/malformed trusted role.

### Success Criteria:

#### Automated Verification:

- Authority unit tests pass, including spoofed user metadata and missing role.
- Type checking and lint pass for authority/configuration changes.

## Phase 2: Guarded employee provisioning

### Overview

Deliver the administrator form, guarded POST and role-aware navigation.

### Changes Required:

#### 1. HTTP and Auth Admin integration

**Files:** `src/lib/employees/http.ts`, `src/lib/employees/service.ts`, `src/pages/api/employees/index.ts` (all new), `src/lib/contracts/http.ts`, `src/env.d.ts`.

**Intent:** Enforce 401/403 before privileged work and create only employee accounts with safe errors.

**Contract:** POST `/api/employees` checks current identity, administrator role, same origin and strict fields. Returns 422 validation, 409 duplicate, 503 unavailable or 303 to a static success state. No password/user/token is included in response, URL or logs. `/employees` and `/api/employees` join protected no-store routes.

#### 2. Administrator UI

**Files:** `src/pages/employees/index.astro`, `src/components/employees/EmployeeForm.tsx` (new), `src/components/Topbar.astro`.

**Intent:** Provide clear account creation and navigation only for administrators while direct employee requests remain forbidden.

**Contract:** Semantic tokens and shared Button; labelled email/password, appropriate autocomplete, linked inline errors, pending-disabled submit and keyboard focus. Password is cleared after server validation. Success contains no private account fields. Existing employee navigation remains functional.

#### 3. HTTP/validation tests

**Files:** `tests/employees/http.test.ts` (new).

**Intent:** Prove denied requests never invoke provisioning and validation cannot inject authority.

**Contract:** Tests cover anonymous, employee, spoofed roles, cross-origin, malformed/missing/duplicate fields, invalid email/password, success, duplicate and provider failure. Deliberate-break check demonstrates the role guard is protected.

### Success Criteria:

#### Automated Verification:

- Employee HTTP and validation tests pass; deliberate role-guard break makes tests fail.
- Build, Astro check, lint and dashboard contract check pass.

## Phase 3: Persistence, browser verification and review

### Overview

Verify real auth boundaries and both UI sizes against a separate session-labelled disposable stack.

### Changes Required:

#### 1. Built-runtime smoke

**Files:** `scripts/smoke-employees.mjs` (new), `package.json`.

**Intent:** Exercise real auth persistence, the operator association and built server boundary with strict disposable binding guards.

**Contract:** Refuse non-loopback, unlabeled, mismatched-port or retained projects. Test anonymous/employee denials, metadata spoofing, first-admin confirmed-account association, admin provisioning, duplicate/concurrent requests, login, shared CRM operations, public signup closure and no client credential exposure. Clean only owned fixtures; optionally retain session preview for inspection.

#### 2. Review evidence

**Files:** `context/changes/administrator-provisions-employees/reviews/impl-review.md` (new).

**Intent:** Map actual observations to every requirement and disclose review method and gaps.

**Contract:** Full phases 1–3 serial review; no independent approval claim without an independent reviewer. No archive or publishing.

### Success Criteria:

#### Automated Verification:

- Isolated built-runtime security and persistence smoke passes with credential exposure checks.
- Existing contract/invoice suites pass on the isolated stack.

#### Manual Verification:

- Desktop administrator creation, validation, duplicate feedback, employee denial and shared CRM navigation are verified in the session Browser panel.
- Genuine 390x844 administrator form, keyboard focus, feedback, long identifiers and overflow are verified without changing retained resources.
- Full phases 1–3 implementation review has no unresolved actionable findings and records evidence and limitations.

## Testing Strategy

Use focused authority and HTTP unit tests, real Auth Admin and cookie-session built-runtime smoke, and existing contract/invoice regression suites. Break the authority predicate after staging, confirm tests fail, restore exactly, and rerun. Browser checks cover idle, focus, pending/disabled, validation error, duplicate error and success; empty account-list state is not applicable because this slice has no listing. Unauthenticated and forbidden views are checked directly. Screenshots and temporary fixture credentials remain outside source control.

## Performance Considerations

One authenticated `getUser` already occurs per request; only an authorized valid submission calls Auth Admin. No new polling, account scanning or database queries are required.

## Migration Notes

No schema migration. Existing accounts without trusted administrator metadata remain employees with unchanged shared access. Operator association is explicit and independently verifies confirmation before modifying one UUID. Removing the metadata role revokes provisioning on subsequent authenticated requests; rollback of application code does not delete employees. Service credentials are server-only secrets and are never distributed to clients.

## References

- Authoritative `D:/Project/10Devs/context/foundation/roadmap.md`, S-08.
- PRD FR-001, FR-011, Access Control and Business Logic (credential-bearing source text excluded).
- `src/middleware.ts`, `src/lib/supabase.ts`, `src/lib/contracts/http.ts`.
- `astro.config.mjs`, `supabase/config.toml`, `src/components/ui/button.tsx`.

## Progress

### Phase 1: Trusted authority and operator association

#### Automated

- [x] 1.1 Authority unit tests pass, including spoofed user metadata and missing role. — b70b238
- [x] 1.2 Type checking and lint pass for authority/configuration changes. — b70b238

### Phase 2: Guarded employee provisioning

#### Automated

- [x] 2.1 Employee HTTP and validation tests pass; deliberate role-guard break makes tests fail. — 13bf74c
- [x] 2.2 Build, Astro check, lint and dashboard contract check pass. — 13bf74c

### Phase 3: Persistence, browser verification and review

#### Automated

- [x] 3.1 Isolated built-runtime security and persistence smoke passes with credential exposure checks. — 7efd3b6
- [x] 3.2 Existing contract/invoice suites pass on the isolated stack. — 7efd3b6

#### Manual

- [x] 3.3 Desktop administrator creation, validation, duplicate feedback, employee denial and shared CRM navigation are verified in the session Browser panel. — 7efd3b6
- [x] 3.4 Genuine 390x844 administrator form, keyboard focus, feedback, long identifiers and overflow are verified without changing retained resources. — 7efd3b6
- [x] 3.5 Full phases 1–3 implementation review has no unresolved actionable findings and records evidence and limitations. — 7efd3b6
