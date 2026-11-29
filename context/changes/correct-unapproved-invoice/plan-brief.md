# Correct or Regenerate an Unapproved Invoice — Plan Brief

> Full plan: [plan.md](plan.md)

## What & Why

Deliver S-05: employees fix unapproved invoice records or deliberately replace their contents from the current contract without creating a duplicate billing period.

## Starting Point

S-03 generates recurring snapshots; S-04 edits contracts prospectively. Invoice snapshots are shared read-only records with no single-invoice workflow or mutation revision. Local source is 668cff5; prerequisite migrations are applied and retained records were verified unchanged.

## Desired End State

Employees open first or recurring invoices, correct allowed values, and reopen the same record. Regeneration previews the exact current-contract replacement, warns of lost corrections and requires confirmation. A changed invoice or contract invalidates the preview.

## Key Decisions Made

| Decision | Choice | Why | Source |
| --- | --- | --- | --- |
| Editable fields | Customer details, insurance category/subject, policy number and amount | Supports invoice-specific corrections | User 1A |
| Fixed context | Identity, linked contract, due date, created time, PLN, status; payment cycle read-only for edits | Preserves billing identity | User/PRD |
| Regeneration | Copy all current contract snapshot fields, including cycle and optional nulls | Explicit FR-006 replacement | PRD |
| Confirmation | Exact preview; reject if invoice or contract changes | Confirm only the displayed replacement | User 2A |
| Concurrency | Invoice revision; compare both revisions for regeneration | Reuse existing stale-edit pattern | Planner |
| Unchanged saves | Successful no-op without revision increment | Matches contract amendments | Planner |
| Access | Shared employees, narrow RPCs; direct table writes denied | Preserve database safety boundary | Existing architecture |

## Scope

**In scope:** direct correction, exact regeneration preview/confirm, stable invoice routes, optimistic concurrency, preserved period/identity, local tests and release guidance.

**Out of scope:** approval, cancellation/replacements, bulk work, payment/PDF/delivery, global invoice list, dashboard restyle, production deployment.

## Architecture / Approach

PostgreSQL enforces field/status/revision constraints. Session-bound HTTP routes call narrow mutations and retain validation input. Regeneration serializes with contract amendments and copies the authoritative row only after the preview revisions match. Existing billing never rewrites saved invoices.

## Phases at a Glance

| Phase | Deliverable | Main risk |
| --- | --- | --- |
| 1. Safe invoice mutations | Additive schema, exact validation, restricted RPCs and persistence tests | Incorrect overwrite or duplicate |
| 2. Employee invoice flow | Stable detail/edit/preview routes, confirmation and HTTP tests | Stale or misleading replacement |
| 3. End-to-end verification | Two-employee built smoke, CI and rollout guide | Incomplete safety evidence |

**Prerequisites:** S-04 merged source and local migrations, Docker, disposable local Supabase, existing build tooling.
**Estimated effort:** Not estimated; implement one verified phase at a time.

## Open Risks & Assumptions

- Keep contract-history data in every retained-data backup; public/auth alone is insufficient.
- New invoice pages are functional additions; existing view edits add navigation only.
- Local checks do not establish hosted deployment compatibility or capacity.

## Success Criteria (Summary)

- Both employees can correct or regenerate one unapproved invoice without changing its identity, due date, contract or other invoices.
- Exact preview and version guards prevent silent overwrites; unauthorized writes remain denied.
- Regression, built smoke, build/type/lint and human flow checks pass.

## References

- [Roadmap](../../foundation/roadmap.md), PRD FR-005/FR-006, S-04 plan and user decisions 1A/2A.
