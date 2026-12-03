# Approve an Invoice Record — Plan Brief

> Full plan: context/changes/approve-invoice-record/plan.md

## What & Why

Deliver S-06: employees explicitly approve the invoice they reviewed, then retain it read-only. This completes FR-007 while protecting the correction workflow against concurrent changes.

## Starting Point

S-05 supplies revisions, shared reads, correction/regeneration RPCs and invoice routes. Only unapproved status exists, and displays hardcode that label.

## Desired End State

Either employee reviews a saved first or recurring invoice on a separate confirmation page. Approval records server time and employee UUID reference, blocks edits/regeneration and survives retries unchanged. Later invoices continue generating normally.

## Key Decisions Made

| Decision     | Choice                                                      | Why                                        |
| ------------ | ----------------------------------------------------------- | ------------------------------------------ |
| Confirmation | Separate review/confirm page                                | Explicit user choice 1A                    |
| Attribution  | Server timestamp and authenticated UUID; visible on details | User choice 2A provides traceability       |
| Retry        | Existing approved result succeeds without mutation          | User choice 3A avoids false retry failures |
| Freshness    | Stale unapproved revision conflicts                         | Prevent approval of unseen corrections     |
| Scope        | No unapprove or S-07 cancellation                           | Preserve roadmap boundary                  |

## Scope

**In scope:**

- Atomic approval, immutable attribution and shared status presentation.
- Session-only review/confirmation and existing correction guards.
- Concurrency, access, scheduling, migration and built smoke verification.

**Out of scope:**

- Cancellation/replacement, bulk approval, private user directory, PDFs and payments.
- Scheduler-policy changes, UI restyling and hosted rollout.

## Architecture / Approach

Use one invoice row lock and the existing revision counter. Keep direct table writes denied. Confirmation posts only revision and explicit action; PostgreSQL supplies status, time and actor. Existing status guards block corrections; a shared presentation mapping supplies accurate labels.

## Phases at a Glance

| Phase                      | What it delivers                                | Key risk                                      |
| -------------------------- | ----------------------------------------------- | --------------------------------------------- |
| 1. Persist approval safely | Migration, RPC, types, repository and tests     | Approval/edit races                           |
| 2. Employee approval flow  | Review/confirm, accurate status and attribution | Stale review or misleading retry              |
| 3. Complete verification   | Built two-employee smoke, CI and guide          | Local data safety and scheduling preservation |

**Prerequisites:** Local S-05 code, Docker/Supabase, two disposable employees, verified complete backup before resets.
**Estimated effort:** Three implementation phases with automated gates and manual confirmation for UI/end-to-end behavior.

## Open Risks & Assumptions

- Store employee UUID reference without an email lookup; account deletion remains outside this change.
- Synthetic-time dispatch runs only on an empty disposable local database.
- Hosted deployment and remote CI remain separate and unverified until observed.

## Success Criteria (Summary)

- Employees explicitly approve exactly the reviewed saved snapshot and see attribution.
- Repeated approval preserves the original result; stale review and old correction forms cannot overwrite it.
- Later invoices generate independently; all gates and manual criteria pass with retained local data restored.

## References

- PRD FR-007 and roadmap S-06.
- User decisions 1A, 2A, 3A and approved phases, 2026-12-03.
- Archived S-05 plan and verification guide, read-only.
