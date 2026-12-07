# Copy contract — Plan Brief

> Full plan: [plan.md](plan.md)

## What & Why

Deliver FR-010 by letting an employee prepare an editable copy of a saved contract from an explicitly chosen start date. Save creates a separate obligation and its own invoice schedule while preserving the original.

## Starting Point

Existing creation already supplies validation, exact amounts, shared access, retry uniqueness and automatic invoices. No copy entry exists. The ordinary per-user tab draft needs isolation from copied data.

## Desired End State

Copy contract opens current saved business fields, a blank required start date and an editable original end date. The employee edits and saves with a fresh identity. Cancel/Back leave the database unchanged; retries create only one copy.

## Key Decisions Made

| Decision     | Choice                                             | Reason                                                                  |
| ------------ | -------------------------------------------------- | ----------------------------------------------------------------------- |
| Source       | Current saved business fields                      | FR-010 copies a contract, not historical invoices or versions.          |
| Dates        | Explicit new start; existing end remains editable  | No duration shift is specified; existing date-order validation applies. |
| Persistence  | Existing authenticated create flow                 | Reuses exact amounts, retries, history and invoice behavior.            |
| Identity     | Fresh contract/submission; old submission rejected | Copy must be independent.                                               |
| Drafts       | Per user and source                                | Ordinary drafts cannot overwrite copy seeds.                            |
| Verification | Disposable stack plus actual desktop/mobile        | Proves immutability and scheduling across real boundaries.              |

## Scope

**In scope:** copy preparation, editing, validation, isolated drafts, independent save/schedule, original immutability, retries and verification.

**Out of scope:** automatic renewal, inferred date shifts, historical reconstruction, persistent lineage, schema changes, publication, archive or roadmap changes.

## Architecture / Approach

A source-specific copy page seeds the existing form. A guarded source-specific POST delegates the existing create operation. Draft keys separate copy sources and ordinary creation. No source updates or invoice copying occur.

## Phases at a Glance

| Phase | Delivery                             | Main risk                              |
| ----- | ------------------------------------ | -------------------------------------- |
| 1     | Copy seed and HTTP guards            | Old identity or unauthorized context   |
| 2     | View/navigation and isolated drafts  | Draft contamination or mobile overflow |
| 3     | Persistence, browser and full review | Source mutation or incorrect schedule  |

**Prerequisites:** clean base e5ce827 and isolated session-labelled database.
**Estimated effort:** three focused implementation and verification phases.

## Open Risks & Assumptions

No unresolved material domain question. A selected start later than the retained end requires editing the end before saving; the UI explains that existing date rule. Existing genuine mobile tab will be preserved and verified by screenshot evidence.

## Success Criteria (Summary)

- Employee edits and saves an independent contract from a chosen date.
- Original contract, historical terms and invoices remain byte-for-byte unchanged.
- Date/auth/retry/scheduling gates and desktop/mobile flows pass; full review has no unresolved findings.
