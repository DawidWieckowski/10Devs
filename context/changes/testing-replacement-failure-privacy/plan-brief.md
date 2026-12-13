# Cancellation and replacement failure privacy — Plan Brief

> Full plan: [plan.md](plan.md)
> Research: [research.md](research.md)
> Current state: implemented and locally verified after explicit human authorization; the original planning scope below is historical

## What & Why

Protect one remaining Phase 1 R6 scenario: a failed cancellation/replacement RPC leaks private diagnostics while the employee receives failure feedback. The existing code sanitizes this path; the gap is a real-composition privacy assertion, not a demonstrated vulnerability.

## Starting Point

Main `c4e1e01` contains the verified scheduler scenario. R5 provisioning, spoofing, crafted-field and approved-history alternatives already have substantive inspected assertions. Existing replacement HTTP tests supply result kinds directly, so they do not prove privacy through the actual repository and SDK.

## Desired End State

Hostile upstream HTTP errors and transport Error/cause diagnostics produce a generic visible 503 form without private console/caller output. A synthetic success still yields the permitted successor redirect. Deliberate raw logging and false success each turn the intended assertion red, followed by exact restoration and green checks.

## Key Decisions Made

| Decision       | Choice                                                                   | Why                                                                                                               | Source   |
| -------------- | ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- | -------- |
| Selected gap   | R6 cancellation/replacement RPC failure output                           | Adds protection on the sensitive approved-invoice operation without repeating existing history/provisioning tests | Research |
| Cheapest layer | Real HTTP helper + repository + installed SDK; fake fetch                | Exercises missing translation without DB/browser cost                                                             | Research |
| Oracle         | Canonical R6 audiences and S-07 safe-failure contract                    | Independent of current implementation literals                                                                    | Research |
| Cases          | Two upstream failure shapes and one success control                      | Distinct diagnostic boundaries with an allowed-behavior check                                                     | Plan     |
| Scope          | Returned form/console; not Astro HTML, real authority or persisted state | Keeps claims aligned with observable evidence                                                                     | Research |
| Workflow       | Save research/plan only; ledger delta proposed                           | Current authorization excludes execution and guide edits                                                          | User     |

## Scope

**In scope:** future setup/observer safety, hostile RPC error, rejected transport Error/cause, safe failure state, allowed success/authentication, sensitivity and focused gates.

**Out of scope:** R5/S-08 duplicates, per-user ownership restrictions, scheduler changes, real network/auth/DB, browser/e2e, new dependency/seam, runtime/production changes and broad rollout completion. No implementation, installs, tests, commits, publication, guide edits or archives in this task.

## Architecture / Approach

Append a small test group to existing `tests/invoices/http.test.ts`. Use real `submitInvoiceReplacement` and `cancelAndReplaceInvoice` with a real Supabase client configured with per-client fake fetch and a synthetic token. Capture console without forwarding; inspect returned forms and Error message/stack/cause. Guard against real transport, serialize cases and restore globals on both exit paths.

## Phases at a Glance

| Phase                                                     | Deliverable                                                                         | Main risk                                                    |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| 1. Existing runner and hermetic observation setup         | Existing runner/client interfaces, private-field observer and cleanup proof         | Blind capture, outbound fallback or contaminated globals     |
| 2. Real failure composition and permitted success control | Two failure cases and success control through actual application/SDK layers         | Private diagnostics escape or failure masquerades as success |
| 3. Failure sensitivity, focused gates and scoped recipe   | Intended red/restore/green proposals, regressions/types/lint/build and local recipe | False confidence or unreverted mutation                      |

**Prerequisites:** future implementation authorization, compatible existing Node/dependencies and installed SDK interfaces confirmed during setup. No external service is required.

**Estimated effort:** one focused future implementation session if setup matches inspected interfaces.

## Open Risks & Assumptions

- No domain decision remains unresolved. Runtime setup and test behavior are statically grounded but unexecuted.
- A repository rethrow can remain safe because the HTTP layer catches it; sensitivity must target an actual escaped diagnostic or false-success output.
- Final rendered responses, real authentication, persistence and hosted telemetry remain outside this proof. A guide update requires later authorization and actual evidence.

## Success Criteria (Summary)

- Both upstream failures yield visible, refreshable 503 forms without private outputs.
- Success preserves the intended command and safe successor navigation.
- Meaningful mutants fail; exact restored source and focused/static/build gates pass during future execution.

## References

- [Research and coverage comparison](research.md).
- [Full plan and proposed-only ledger delta](plan.md#proposed-ledger-delta--not-applied).
- Canonical `context/foundation/test-plan.md`, R6 and partial Phase 1 ledger.

## Execution result — 2026-12-13

Three phases and seven criteria completed. HTTP 19/19, invoice 64/64, contract 20/20 and compiler/Astro/lint/build pass. Separate raw-log and false-success mutations failed the intended assertions, with exact restoration and green after each. No production diff, guide update, main integration or broad rollout closure. Full serial local review/evidence is in the existing replacement-failure-privacy-planning.md session artifact; independent approval is not provided.
