# Administrator provisions employees — Plan Brief

> Full plan: [plan.md](plan.md)

## What & Why

Deliver S-08: a designated administrator creates employee accounts while retaining all existing employee capabilities. Employees cannot create accounts and public registration stays closed.

## Starting Point

S-07 is archived at clean base `52ec7b5`. Cookie authentication and shared CRM access exist; public signup is disabled. No administrator boundary exists yet.

## Desired End State

An operator associates a confirmed account UUID with administrator authority without embedding credentials. Administrators create confirmed employees through a protected form. Employees sign in normally and share contracts and invoices; direct unauthorized provisioning requests fail.

## Key Decisions Made

| Decision            | Choice                                                                          | Why                                                                         |
| ------------------- | ------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Authority           | Trusted `app_metadata.crm_role` from authenticated `getUser`                    | User-editable metadata cannot self-promote.                                 |
| First administrator | Explicit operator-only UUID association with confirmation check                 | No hardcoded privileged identity or password.                               |
| Account creation    | Server Auth Admin; email and initial password; fixed employee role              | Matches email/password login without adding an email invitation dependency. |
| Input               | Strict single fields; existing six-character minimum; passwords never reflected | Rejects role injection and accidental secret disclosure.                    |
| Duplicates          | Auth provider uniqueness; conflict leaves original unchanged                    | Repeated and concurrent creation cannot reset another account.              |
| Verification        | Disposable labelled stack; built runtime and real desktop/mobile browser        | Tests actual permission and persistence boundaries.                         |
| Review              | Serial full review disclosed                                                    | No independent review is claimed; publishing is not authorized.             |

## Scope

**In scope:** trusted authority, operator association, employee creation, validation and failure feedback, protected navigation, security/persistence tests, desktop/mobile verification.

**Out of scope:** extra roles, account listing/deletion, web role assignment, invitations, recovery redesign, hosted changes, S-07 changes and S-08 archive.

## Architecture / Approach

Existing middleware authenticates sessions. A shared role predicate gates the page and POST. The POST requires same origin and strict validated input before the server-only service client creates a confirmed employee. Navigation reflects the same predicate. No CRM data policies change.

## Phases at a Glance

| Phase           | Delivery                                                  | Main risk                                                 |
| --------------- | --------------------------------------------------------- | --------------------------------------------------------- |
| 1. Authority    | Trusted predicate, operator tool, server config and tests | Self-promotion or wrong account association               |
| 2. Provisioning | Form, POST, safe feedback and unit coverage               | Privileged call before authorization or password exposure |
| 3. Verification | Built smoke, regression suites, desktop/mobile and review | Mock coverage missing real auth behavior                  |

**Prerequisites:** clean S-07 base, installed dependencies and a separate labelled disposable stack.
**Estimated effort:** three focused implementation/verification phases.

## Open Risks & Assumptions

- Service credentials must be configured privately by the operator; missing configuration fails closed.
- First-administrator association is tested with disposable confirmed users; no retained or hosted account is modified.
- Worker roadmap is absent. Main roadmap status drift is reported and not repaired as part of this slice.

## Success Criteria (Summary)

- Administrator creates an employee who can sign in and use shared CRM capabilities.
- Anonymous, ordinary employee, spoofed-role and cross-origin requests cannot create accounts.
- Passwords and privileged keys do not appear in client artifacts or feedback; desktop and genuine mobile workflows pass.
