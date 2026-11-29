# Frame Brief: Amend a contract for future invoices

## Reported Observation

S-04 asks employees to correct saved contracts while preserving existing invoice records. After downtime, some periods can already be due without an invoice row.

## Initial Framing

Adding a contract edit form appears sufficient because generated invoices are stored as snapshots.

## Dimension Map

The definition of future controls which amount, customer fields and schedule apply. Changing a schedule can remove overdue periods as well as change invoice values. The same-day boundary, recurrence anchor, overlapping saves and create retries affect the implementation.

## Hypothesis Investigation

S-03 calculates every missing due date from the current contract and copies current fields into the invoice. Updating the row alone can change both the dates recovered and the contents of an overdue invoice. Generating the entire backlog at save time could preserve those periods, but makes saves depend on catch-up volume and bypasses the scheduler's bounded workload. Effective-dated terms let the existing scheduler recover each period under its applicable schedule.

## Narrowing Signals

US-01 says corrections affect only future invoices and each missed period is recovered separately. FR-004 and Business Logic tie creation and content to the due date. FR-006 explicitly uses current contract terms for deliberate regeneration, which supports treating automatic recovery as a separate operation.

## Cross-System Convention

S-03 evaluates dates in Europe/Warsaw and recurs from the original start day, clamping short months without drift. Use that local date for the cutover and keep the original recurrence anchor after billing begins.

## Reframed (or Confirmed) Problem Statement

Let an employee correct a saved contract while preserving existing invoice snapshots and defining which contract terms apply to each missing billing period.

## Confidence

High that effective-date handling is necessary under the recommended interpretation. The PRD leaves the treatment of due-but-missing invoices and the same-day cutover implicit.

## What Changes for /10x-plan

Propose old terms for periods due through the save date in Warsaw and amended terms for later periods. Confirm this policy before implementation. Apply cycle and end-date corrections prospectively. Allow start-date correction while both dates are future and no invoice exists. This schedule rule is also a draft proposal.

## References

- `context/foundation/prd.md` — US-01, FR-003, FR-004, FR-006 and Business Logic
- Local roadmap — S-04, depending on S-03
- `supabase/migrations/20261111000300_recurring_invoice_dispatch.sql`
