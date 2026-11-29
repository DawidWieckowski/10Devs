---
project: 10Devs
version: 1
status: draft
created: 2026-10-29
updated: 2026-11-29
prd_version: 1
main_goal: low-complexity
top_blocker: time
milestone_id: usable-contract-invoice-workflow
milestone_seq: 1
milestone_status: open
---

# Roadmap: 10Devs

> Derived from the PRD and auto-researched, user-confirmed codebase baseline.
> Edit in place; the next milestone continues this file. Archive only when an independent roadmap replaces it.
> Items are listed in dependency order; At a glance is the index. No application changes or change folders are created by this roadmap.

## Milestone

**M-1: Employees manage contracts and automatic invoice records** — Status: open

- **Intent:** Deliver the required internal workflow from saving a contract to automatic invoice creation, review and retained replacement history, with administrator-created employee accounts. Favor low complexity and bounded outcomes because available development attention is limited.
- **Source materials:** context/foundation/prd.md (v1); supplementary shaping notes, tech-stack, infrastructure decision and deployment plan/status.
- **Done when:** every F-NN and S-NN below is done, and the declared invoice/access behaviors work together end to end. There are no F-NN items in this milestone.
- **Scope anchors:** US-01; FR-001–FR-008, FR-010, FR-011; Business Logic; Access Control. FR-009 is explicitly parked as optional.

## Vision recap

An employee handling insurance contracts manually tracks invoice dates and copies customer details and amounts, causing incorrect or missing invoice records. The CRM should create records according to each contract's payment cycle. Payment tracking and reminders belong to the later product vision, outside this milestone.

## North star

Here, north star means the smallest end-to-end employee flow that demonstrates the central product behavior.

**S-02: Save a contract and see its first due invoice automatically** — S-01 enables the contract entry, and S-02 demonstrates the primary success criterion without waiting for a later billing period. Keep the two changes independently plannable rather than absorbing the whole product into the first slice.

## At a glance

| ID | Change ID | Outcome (user can …) | Prerequisites | PRD refs | Status |
| --- | --- | --- | --- | --- | --- |
| S-01 | save-insurance-contract | An authenticated employee can save and reopen a contract with customer details, insured subject, amount, start/end dates and the supported payment cycle; unauthenticated CRM access returns HTTP 401. | — | FR-001, FR-002 | done |
| S-02 | first-automatic-contract-invoice | An employee saves a contract and sees its first due invoice appear automatically with the correct customer and amount, once only for that contract period. | S-01 | US-01, FR-004 | done |
| S-03 | recurring-invoice-catch-up | An employee sees later due invoices appear automatically for all supported cycles, including one separate invoice for each missed period after downtime, regardless of previous approval. | S-02 | US-01, FR-004 | done |
| S-04 | amend-contract-future-invoices | An employee corrects a saved contract; changes affect only future invoices while existing invoice records remain unchanged. | S-03 | US-01, FR-003 | ready |
| S-05 | correct-unapproved-invoice | An employee edits an unapproved invoice or deliberately replaces its contents from the current contract, losing earlier manual corrections without creating another invoice for the same period. | S-04 | US-01, FR-005, FR-006 | proposed |
| S-06 | approve-invoice-record | An employee reviews and approves an invoice; approved records no longer accept the unapproved edit or regeneration flow. | S-05 | US-01, FR-007 | proposed |
| S-07 | cancel-and-replace-approved-invoice | An employee cancels an approved invoice and creates its linked replacement for the same period; the cancelled record remains visible in history without an unrelated duplicate. | S-06 | FR-008 | proposed |
| S-08 | administrator-provisions-employees | A designated administrator creates employee accounts and retains employee capabilities; ordinary employees cannot create accounts, and public registration remains closed. | — | FR-001, FR-011 | ready |
| S-09 | copy-contract-from-selected-date | An employee copies an existing contract from a selected start date, edits its details and saves it as a separate contract using the established invoice behavior. | S-04 | FR-010 | proposed |

## Streams

Navigation aid only; item dependencies remain canonical. Every item appears in exactly one chain. Potential parallel work is not a recommendation to spread limited attention across all tracks.

| Stream | Theme | Chain | Note |
| --- | --- | --- | --- |
| A | Contract and invoice workflow | S-01 → S-02 → S-03 → S-04 → S-05 → S-06 → S-07 → S-09 | Reading order favors the first automatic invoice; S-09 branches from S-04 and need not wait for S-07. |
| B | Administrator-provisioned access | S-08 | Independent of business entities; coordinate shared access-control changes with Stream A. |

## Baseline

Repository baseline inspected on 2026-10-29 and confirmed by the user. Existing integration and recorded deployment are retained; neither is a completed CRM product flow.

- **Frontend:** present — starter UI, routing and components; chosen stack per tech-stack.md, corroborated by package.json.
- **Backend / API:** partial — authentication endpoints only; no CRM business operations (src/pages/api/auth/signin.ts:13; src/pages/dashboard.astro:14).
- **Data:** partial — provider configuration and cookie client exist, but repository CRM schema, migrations and customer/contract/invoice persistence are absent (supabase/config.toml:58; src/lib/supabase.ts:9).
- **Auth:** partial — email/password authentication exists; administrator authorization and account management do not. Anonymous dashboard access currently redirects instead of the PRD-required HTTP 401 (src/middleware.ts:4,19–21).
- **Deploy / infra:** present as a recorded deployment baseline — hosting is selected per tech-stack.md; publication and hosted smoke results are recorded in context/deployment/deploy-status.md. Live service was not rechecked for this roadmap. CI is configured, automatic deployment is absent (.github/workflows/ci.yml:3–25).
- **Observability:** partial — Worker logs enabled; no business-job instrumentation or alerts yet (wrangler.jsonc:12).

The deployment record contains superseded early status notes followed by successful publication evidence. This roadmap uses the final recorded outcome, not the earlier pending state. No current billing or uptime assertion is made. There is no lessons register and no technical-roadmap forward section in the shaping notes.

## Foundations

No standalone foundations are justified. Introduce minimal persistence, access enforcement and verification within S-01, invoice consistency and bounded first-invoice-only scheduling within S-02, and recurring-period catch-up and operational failure visibility within S-03. This avoids building complete technical layers ahead of user value. Existing login and deployment are not repeated as setup work.

## Slices

### S-01: Save and reopen an insurance contract

- **Outcome:** An authenticated employee can save and reopen a contract with customer details, insured subject, amount, start/end dates and the supported payment cycle; unauthenticated CRM access returns HTTP 401.
- **Change ID:** save-insurance-contract
- **PRD refs:** FR-001, FR-002
- **Prerequisites:** —
- **Parallel with:** S-08
- **Blockers:** —
- **Unknowns:** Which exact customer and insured-subject fields make a contract valid? — Owner: user. Block: no. Resolve during slice planning; the PRD names these concepts but not their field inventory.
- **Risk:** Persisting an incomplete contract or allowing unauthorized access would invalidate every later invoice.
- **Status:** done

### S-02: See the first due invoice from a saved contract

- **Outcome:** An employee saves a contract and sees its first due invoice appear automatically with the correct customer and amount, once only for that contract period.
- **Change ID:** first-automatic-contract-invoice
- **PRD refs:** US-01, FR-004
- **Prerequisites:** S-01
- **Parallel with:** S-08
- **Blockers:** —
- **Unknowns:** —
- **Risk:** Duplicate processing or using mutable contract data can produce an incorrect first invoice.
- **Status:** done
- **Completion evidence:** All three phases and 13/13 criteria verified; implementation closeout `35b1ad3`. Full review: [APPROVED, zero findings](../changes/first-automatic-contract-invoice/reviews/impl-review.md). Production deployment is outside this completion; the change remains active until archival.

### S-03: Receive recurring invoices and recover missed periods

- **Outcome:** An employee sees later due invoices appear automatically for all supported cycles, including one separate invoice for each missed period after downtime, regardless of previous approval.
- **Change ID:** recurring-invoice-catch-up
- **PRD refs:** US-01, FR-004
- **Prerequisites:** S-02
- **Parallel with:** S-08
- **Blockers:** —
- **Unknowns:** What execution cadence will meet the agreed billing-date behavior within the existing hosting constraints? — Owner: team. Block: no. Resolve and verify during slice planning without changing billing dates.
- **Risk:** Month-end dates, end-date inclusion and repeated recovery runs must not skip or duplicate an obligation.
- **Status:** done

### S-04: Correct a contract without rewriting issued invoices

- **Outcome:** An employee corrects a saved contract; changes affect only future invoices while existing invoice records remain unchanged.
- **Change ID:** amend-contract-future-invoices
- **PRD refs:** US-01, FR-003
- **Prerequisites:** S-03
- **Parallel with:** S-08
- **Blockers:** —
- **Unknowns:** How will an amendment preserve earlier period data when recovery runs later? — Owner: team. Block: no. Resolve the consistency approach during planning against the PRD rule that existing records stay unchanged.
- **Risk:** Applying an amendment retroactively can corrupt the history that catch-up processing and invoice review depend on.
- **Status:** ready

### S-05: Correct or regenerate an unapproved invoice

- **Outcome:** An employee edits an unapproved invoice or deliberately replaces its contents from the current contract, losing earlier manual corrections without creating another invoice for the same period.
- **Change ID:** correct-unapproved-invoice
- **PRD refs:** US-01, FR-005, FR-006
- **Prerequisites:** S-04
- **Parallel with:** S-08, S-09
- **Blockers:** —
- **Unknowns:** —
- **Risk:** Regeneration can silently discard manual changes unless replacement is explicit to the employee.
- **Status:** proposed

### S-06: Approve an invoice record

- **Outcome:** An employee reviews and approves an invoice; approved records no longer accept the unapproved edit or regeneration flow.
- **Change ID:** approve-invoice-record
- **PRD refs:** US-01, FR-007
- **Prerequisites:** S-05
- **Parallel with:** S-08, S-09
- **Blockers:** —
- **Unknowns:** —
- **Risk:** A concurrent edit and approval must not leave an approved record with unreviewed contents.
- **Status:** proposed

### S-07: Cancel an approved invoice and retain linked replacement history

- **Outcome:** An employee cancels an approved invoice and creates its linked replacement for the same period; the cancelled record remains visible in history without an unrelated duplicate.
- **Change ID:** cancel-and-replace-approved-invoice
- **PRD refs:** FR-008
- **Prerequisites:** S-06
- **Parallel with:** S-08, S-09
- **Blockers:** —
- **Unknowns:** —
- **Risk:** Replacement must preserve history while maintaining the distinction between a valid replacement and a duplicate.
- **Status:** proposed

### S-08: Let an administrator create employee accounts

- **Outcome:** A designated administrator creates employee accounts and retains employee capabilities; ordinary employees cannot create accounts, and public registration remains closed.
- **Change ID:** administrator-provisions-employees
- **PRD refs:** FR-001, FR-011
- **Prerequisites:** —
- **Parallel with:** S-01, S-02, S-03, S-04, S-05, S-06, S-07, S-09
- **Blockers:** —
- **Unknowns:** How will the first administrator be associated with an existing confirmed account without placing credentials in source documents or code? — Owner: team. Block: no. Resolve during planning; do not reproduce the initial password recorded in source materials.
- **Risk:** Administrative authority must be established securely without exposing privileged credentials or granting account creation to employees.
- **Status:** ready

### S-09: Copy a contract from an employee-selected date

- **Outcome:** An employee copies an existing contract from a selected start date, edits its details and saves it as a separate contract using the established invoice behavior.
- **Change ID:** copy-contract-from-selected-date
- **PRD refs:** FR-010
- **Prerequisites:** S-04
- **Parallel with:** S-05, S-06, S-07, S-08
- **Blockers:** —
- **Unknowns:** —
- **Risk:** A copied contract must remain a separate obligation without accidental changes to the original contract or its invoices.
- **Status:** proposed

## Backlog Handoff

| Roadmap ID | Change ID | Suggested issue title | Ready for /10x-plan | Notes |
| --- | --- | --- | --- | --- |
| S-01 | save-insurance-contract | Save and reopen an insurance contract | no | Completed and archived; see Done. |
| S-02 | first-automatic-contract-invoice | See the first due invoice from a saved contract | no | Implemented and reviewed: 13/13 criteria; APPROVED with no findings. Archival remains separate. |
| S-03 | recurring-invoice-catch-up | Receive recurring invoices and recover missed periods | no | Implemented and verified. [PR #2](https://github.com/DawidWieckowski/10Devs/pull/2) merged as `b5340d4` with [green main CI](https://github.com/DawidWieckowski/10Devs/actions/runs/46248043300). Archived, see Done. Production rollout is separate. |
| S-04 | amend-contract-future-invoices | Correct a contract without rewriting issued invoices | yes | S-03 is done. Resolve how amendments affect catch-up during planning. |
| S-05 | correct-unapproved-invoice | Correct or regenerate an unapproved invoice | no | Await S-04. |
| S-06 | approve-invoice-record | Approve an invoice record | no | Await S-05. |
| S-07 | cancel-and-replace-approved-invoice | Cancel an approved invoice and retain linked replacement history | no | Await S-06. |
| S-08 | administrator-provisions-employees | Let an administrator create employee accounts | yes | Ready to plan; resolve listed nonblocking details in planning. |
| S-09 | copy-contract-from-selected-date | Copy a contract from an employee-selected date | no | Await S-04. |

Use Change ID as the stable backlog identifier. S-01 is archived, and S-02 has a completed implementation plan and approved review. S-03 is implemented, verified, merged and archived. Parallel candidates still require coordination when they touch shared access behavior.

## Open Roadmap Questions

None. The PRD's Open Questions section explicitly says its earlier questions are resolved; it contains confirmed access decisions and deferred reminder behavior rather than unanswered questions. Do not reopen those decisions or copy credentials into the roadmap. Planning-level details remain attached to the relevant slices as nonblocking unknowns.

## Parked

- **Upcoming invoice preview (FR-009):** optional in the PRD; not required to prove automatic generation.
- **Partial and full payment marking:** explicitly outside the first release in Non-Goals.
- **Employee payment reminders:** deferred in Non-Goals; the vision does not make them part of this milestone.
- **PDF generation and invoice delivery:** the first release stores invoice records only.
- **Additional roles and case-specific access restrictions:** only employee and administrator roles are required.
- **Automatic contract renewal:** manual employee-requested copying is the declared behavior, covered by S-09.

## Milestone History

## Done

- **S-01: An authenticated employee can save and reopen a contract with customer details, insured subject, amount, start/end dates and the supported payment cycle; unauthenticated CRM access returns HTTP 401.** — Archived 2026-11-10 → `context/archive/2026-10-29-save-insurance-contract/`. Lesson: —.
- **S-03: An employee sees later due invoices appear automatically for all supported cycles, including one separate invoice for each missed period after downtime, regardless of previous approval.** — Archived 2026-11-29 → `context/archive/2026-11-28-recurring-invoice-catch-up/`. Lesson: —.
