# First Automatic Contract Invoice — Plan Brief

> Full plan: [plan.md](plan.md)

## What & Why

Deliver S-02: an employee saves a contract and receives its first invoice when due, with correct immutable customer and amount snapshots.

## Starting Point

S-01 contract saving, RLS, retry safety and detail display exist. Invoice persistence and scheduling are missing. Concurrent dashboard edits are outside this change.

## Desired End State

Already-due saves atomically create one first invoice. Future and existing contracts receive their first invoice through bounded scheduled processing, preserving the original start date. Employees see invoice-owned details on the contract page.

## Key Decisions Made

| Decision | Choice | Reason | Source |
| --- | --- | --- | --- |
| Scheduling | First-only dispatcher in S-02 | Future contracts must work without traffic | User |
| Existing records | Include first-invoice backfill | Existing S-01 contracts join consistently | User |
| Billing dates | Europe/Warsaw, original start date | Existing business rules | PRD/infrastructure |
| Integrity | Atomic trigger and unique contract/due date | Prevent partial saves and duplicates | Planner |
| Processing | Five-minute cadence,100 max per event | Bound work and drain backlog | Planner |
| Display | Existing contract detail | Keep first proof small | Planner |

## Scope

**In scope:** first invoice snapshots, due save hook, shared reads, future/existing first-only processing, tests and release guidance.

**Out of scope:** recurring periods/catch-up, edits/approval, payments/PDF, dashboard restyling and production publication.

## Architecture / Approach

PostgreSQL owns snapshot generation and uniqueness. Existing requests remain session-bound; scheduled Worker execution alone uses a privileged server credential through a restricted RPC. Preserve Astro fetch handling.

## Phases at a Glance

| Phase | Deliverable | Risk |
| --- | --- | --- |
| 1. Generate atomically | Schema, trigger, exact reads and tests | Partial saves/duplicates |
| 2. Show invoice | Detail display and states | Mutable or premature display |
| 3. Schedule and verify | First-only dispatcher, real event smoke, CI and guide | Timezone/privilege/backlog |

**Prerequisites:** completed S-01, Docker/local Supabase and existing Workers tooling.
**Estimated effort:** Not estimated; keep one coherent flow active.

## Open Risks & Assumptions

- Five-minute cadence is a planner default, not an exact-midnight guarantee.
- Existing backlog may take multiple ticks; due dates remain original.
- Production compatibility, secret provisioning and resource headroom need release verification.
- Preserve dirty dashboard, toolkit and roadmap content.

## Success Criteria (Summary)

- Due, future and existing contracts get one correct first invoice.
- Concurrent retries cannot duplicate snapshots; unauthorized writes are denied.
- Tests, actual local scheduled-event smoke, build/types/lint and manual checks pass.

## References

- [Roadmap](../../foundation/roadmap.md), [PRD](../../foundation/prd.md), [Infrastructure](../../foundation/infrastructure.md).
