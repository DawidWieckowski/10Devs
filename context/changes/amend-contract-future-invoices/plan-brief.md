# Amend a Contract for Future Invoices — Plan Brief

> [Full plan](plan.md) · [Frame brief](frame.md)

## What & Why

Let an employee correct a saved contract while preserving existing invoice snapshots and defining which contract terms apply to each missing billing period.

## Starting Point

S-03 creates a separate invoice for each missed period. It reads schedule and invoice fields from the current contract row, so a direct edit can retroactively change catch-up.

## Desired End State

An employee edits a saved contract and sees the corrected details. Existing invoices keep their snapshots. Automatic billing recovers each missing period under the terms that applied on its due date.

## Key Decisions

| Topic                       | Approved decision                                                                                                                                                       | Rationale                                                                                                                                   |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Due but ungenerated periods | Keep old terms through the save date in Warsaw, including today. Apply new terms from the next day.                                                                        | US-01 limits corrections to future invoices and requires a separate invoice for each missed period. FR-004 ties generation to its due date. |
| Schedule edits              | Recalculate future cycle dates from the original anchor, with an inclusive end date. Permit start-date corrections only while both dates are future and no invoice exists. | Preserves S-03 recurrence and first-invoice identity.                                                                                       |
| Persistence                 | Keep effective-dated terms and leave catch-up to the scheduler.                                                                                                            | Saves remain independent of backlog size.                                                                                                   |
| Concurrent edits            | Reject a stale form and prompt reload.                                                                                                                                     | Prevents silent overwrites in the shared workspace.                                                                                         |

## Phases

| Phase                   | Reviewable result                                                                                 |
| ----------------------- | ------------------------------------------------------------------------------------------------- |
| 1. Preserve due periods | Existing snapshots survive migration. Catch-up picks the applicable schedule and terms.           |
| 2. Edit saved contracts | Authenticated employees can save corrections, fix validation errors and recover from stale edits. |

The billing policy is approved. Implementation uses disposable local Supabase. S-03 is already in the isolated branch base.

## Scope

S-04 covers contract corrections and automatic invoice generation. Direct invoice correction and regeneration remain S-05. This plan is local-only.

## References

- `context/foundation/prd.md` — US-01, FR-003, FR-004, FR-006 and Business Logic
- Local roadmap S-04
