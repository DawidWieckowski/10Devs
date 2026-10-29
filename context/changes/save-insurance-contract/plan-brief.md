# Save Insurance Contract — Plan Brief

> Full plan: [plan.md](plan.md)

## What & Why

Deliver roadmap S-01: employees can save and reopen insurance contracts instead of relying on external paperwork. Persist the information needed by the next invoice slice without generating invoices yet.

## Starting Point

The Astro application already has Supabase login and a recorded Cloudflare deployment. It has no CRM tables, migrations, contract screens, or persistence tests; anonymous dashboard access currently redirects instead of returning the required HTTP 401.

## Desired End State

An employee creates a contract, sees its saved details, and reopens it from a shared contract list. Another authenticated employee sees the same record. Anonymous CRM access returns HTTP 401; retrying the same save does not create another contract.

## Key Decisions Made

| Decision            | Choice                                                                                                    | Why                                                                          | Source        |
| ------------------- | --------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | ------------- |
| Customer            | Required name and postal address; optional email, phone, tax ID                                           | Captures useful invoice inputs without separate customer workflows.          | Plan: user    |
| Insured subject     | Required category and description                                                                         | Supports grouping and the specific insured subject.                          | Plan: user    |
| Amount              | Amount per invoice, PLN, two decimal places                                                               | Monthly 1,200.00 means each invoice is 1,200.00, without premium splitting.  | Plan: user    |
| Identification      | Optional policy number; generated CRM reference when absent                                               | Supports incomplete paperwork.                                               | Plan: user    |
| Retry               | Identical retries return the original record                                                              | Avoids accidental duplicate creation without blocking independent contracts. | Plan: user    |
| Dates               | Allow past, current, future, and ended contracts; end >= start                                            | Records existing paperwork accurately, including same-day contracts.         | Plan: user    |
| Cycles and access   | Monthly/semiannual/annual; shared authenticated access; anonymous 401                                     | Preserves the agreed product contract.                                       | PRD / Roadmap |
| Minimal persistence | Customer snapshot on contract; category free text; address multiline                                      | Avoids customer and category management in this slice.                       | Plan: planner |
| Technical bounds    | Positive numeric with explicit scale/range constraints, maximum 9,999,999,999.99 PLN; full UUID reference | Keeps exact money storage and unambiguous identity.                          | Plan: planner |

## Scope

**In scope:**

- Contract create, paginated list, detail, navigation, and validation with retained input.
- Additive schema, authenticated shared access, direct database enforcement, and atomic retry handling.
- Local integration coverage, two-employee verification, and migration/rollback instructions.

**Out of scope:**

- Invoices, scheduling, amendment, copying, deletion, employee provisioning, customer/category management, currency conversion, and premium splitting.
- Duplicate detection across separate submissions; equal policy numbers remain allowed.
- Production migration or deployment as part of planning.

## Architecture / Approach

Reuse Astro server routes and the cookie-bound Supabase client. Store contract snapshots under PostgreSQL constraints and RLS. Form submission validates server-side, saves atomically, and redirects to a canonical detail page. No privileged key enters normal application requests. Same-origin checks protect mutation requests.

## Phases at a Glance

| Phase                          | What it delivers                                   | Key risk                                                               |
| ------------------------------ | -------------------------------------------------- | ---------------------------------------------------------------------- |
| 1. Persist valid contracts     | Schema, validation, shared access, retry-safe save | Database constraints or concurrent retries allow inconsistent records. |
| 2. Create and reopen contracts | Form, list/detail, navigation, and 401 protection  | Error handling loses input or access checks miss a route.              |
| 3. Verify the complete flow    | Two-employee local integration and release guide   | Tests accidentally mutate hosted data or remain unverified.            |

**Prerequisites:** Existing login; Node/npm; Supabase CLI and Docker for disposable integration verification. Hosted schema compatibility must be checked before any later migration.
**Estimated effort:** Not estimated; keep one coherent flow active, in line with the time constraint.

## Open Risks & Assumptions

- Hosted schema was not inspected; incompatible existing schema stops migration for reconciliation.
- Local signup settings differ from the previously confirmed hosted closure; align local settings while retaining admin-provisioned test fixtures.
- Free-text category, snapshot storage, validation limits, and reference format are planner choices, not additional user-confirmed requirements.
- Docker availability and CI execution are not yet verified. No product test or deployment is claimed by this planning work.

## Success Criteria (Summary)

- Employees save and reopen exact contract details across sessions and shared accounts.
- Invalid data is rejected without losing input; identical concurrent retries create one record.
- Anonymous page/API/database access is denied; no invoices are created by S-01.

## References

- [Roadmap](../../foundation/roadmap.md): S-01; [PRD](../../foundation/prd.md): FR-001 and FR-002.
- [Full plan](plan.md): file contracts, automated/manual criteria, and canonical Progress.
