# Invoice deletion — Plan Brief

Full plan: [plan.md](plan.md). Research: [research.md](research.md).

## What and why

Implement real reversible logical deletion for eligible unapproved invoices without erasing financial history, reopening a billing period or stopping future billing. The human explicitly approved the policy and HIGH/zero-question/four-phase outline.

## Starting point and desired outcome

Main `69ab29b` already has state-guarded invoice RPCs, reserved contract/period identity and shared employee authorization. Retaining a Deleted invoice row lets these guards and the scheduler keep doing their job. Users review and confirm deletion, retain a read-only historical record and deliberately restore the same invoice. Approved/cancelled invoices and replacement-chain participants remain ineligible.

## Decisions

| Decision    | Choice                                                                                                                           | Source          |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| Policy      | Unapproved non-chain invoices only; reversible deletion; stored reservation; future billing unchanged; existing shared authority | Human           |
| Persistence | Deleted state plus transactional lifecycle audit; no physical purge                                                              | Research / plan |
| Scope       | Existing patterns and owned tests/UI; no framework or contract retirement                                                        | Plan            |
| Isolation   | New invoice-deletion branch only; main and paused Phase3 untouched; local commits only                                           | Human           |

## Phases

1. Owned setup and database state-machine proof.
2. Repository/API guards and deleted read-only semantics.
3. Confirmation/restore UI with supported desktop browser evidence.
4. Meaningful sensitivity/restoration, final regressions, serial review, local commits and cleanup.

Prerequisites: exact owned backend identity/bindings and blank external telemetry before writes. Reuse current migrations, existing full-state/access assertions and browser fixtures. No paused Phase3 probe or stopped work is needed.

## Scope and risks

No hard purge, approved/cancelled mutation, broken history link, automatic recreation of the deleted period, billing termination, hosted write, main integration or publication. Row-locked transitions and revision handling must remain safe under competing legal requests. Retain the first-period historical placeholder; do not silently substitute a later invoice. Node 24/CI 22 and inherited advisories remain qualifications.

## Success

All 13 execution criteria start pending. User confirmation/actions, direct API/RPC guards, independent persisted-state/cardinality proof, valid deliberate red/exact restoration/fresh green and full regressions/review must be evidenced before completion. No independent review or unsupported mobile evidence is claimed.
