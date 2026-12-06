<!-- IMPL-REVIEW-REPORT -->

# Implementation review: Cancel and replace approved invoices

- **Plan:** context/changes/cancel-and-replace-approved-invoice/plan.md
- **Scope:** Full implementation, including the incomplete mobile verification gate
- **Reviewed phases:** 1, 2, 3
- **Date:** 2026-12-06
- **Verdict:** NEEDS ATTENTION
- **Findings:** 0 unresolved critical, 1 unresolved validation warning, 2 fixed warnings
- **Review method:** Plan-drift and safety/pattern passes performed serially in the implementation session. Independent Orchestrator review was requested, but no reviewer session was available at review completion. This is not an independent provider or native PR approval.

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | PASS    |
| Scope Discipline    | PASS    |
| Safety & Quality    | PASS    |
| Architecture        | PASS    |
| Pattern Consistency | PASS    |
| Success Criteria    | WARNING |

## Requirement-to-evidence mapping

| Requirement                                           | Implementation and observed evidence                                                                                                                                                                                                                                                                                                                                                                                                  |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| S-06 prerequisite                                     | Base 0717b2d contains approval migration, repository, form and reviewed workflow. Baseline 26 unit tests, build, Astro check and lint passed before implementation.                                                                                                                                                                                                                                                                   |
| FR-008 approved cancellation and same contract period | Authenticated cancel_and_replace_invoice locks the original row, requires approved status and reviewed revision, cancels and inserts within one exception-protected transaction. Persistence test proves fixed contract_id/due_date and new identity; built smoke and keyboard browser confirmation prove the actual request path.                                                                                                    |
| Human-selected snapshot copying                       | Every business snapshot field is copied from the approved invoice into an unapproved successor with revision zero and null approval/cancellation attribution. A manually corrected original differs from current contract terms. Persistence asserts every copied field. Deliberately copying 1.00 instead of 0.01 made the new test fail; restoring the function passed.                                                             |
| Duplicate and concurrency protection                  | Partial unique indexes enforce one root and one active invoice per period; predecessor uniqueness enforces one successor. Same-period composite FK prevents unrelated links. Concurrent employees and repeated requests return the same successor without changing original attribution. Injected insert failure rolls cancellation back. Tests cover invalid, stale and nonapproved requests, chains and stable due-date pagination. |
| Cancelled original, history and linkage               | Original saved business fields, approval actor/time, ID and due date remain unchanged; cancellation adds actor/time and revision. Contract lists retain root history. Invoice pages expose predecessor and successor links. Two-employee built requests and desktop navigation confirm cancelled read-only original and editable replacement.                                                                                         |
| Existing successor correction flow                    | Persistence and built smoke edit the successor, regenerate it from current contract, retain its predecessor link and leave the cancelled original unchanged. Desktop browser opens the populated edit form and exposes regeneration/approval links.                                                                                                                                                                                   |
| Authentication and immutability                       | Existing middleware and same-origin boundary protect requests; strict form field/revision validation rejects forged data. RPC derives actor from auth.uid and is granted only to authenticated users; direct employee writes and anonymous RPCs fail. Cancelled originals reject edit, regeneration and reapproval. Private no-store responses are asserted by real built requests.                                                   |
| Scheduled-job compatibility                           | Migration updates the shared contract_history.dispatch conflict clause while retaining historical term selection and locks. Persistence exercises both public dispatch wrappers. Actual built scheduled event preserves original and successor while creating later unapproved periods once.                                                                                                                                          |
| Desktop UI                                            | At 1920 × 1080: real login, exact review, non-mutating Back, visible focus, Tab/Shift+Tab and Enter confirmation, successor actions, both history links, cancelled attribution/read-only display, and populated successor edit form. After rebuilding the Layout fix, the error log contained only the previous fixture-origin error and none from the rebuilt origin.                                                                |
| Mobile UI                                             | Not verified at 390 × 844. Supported Browser interface has no viewport/resize command; Orchestrator confirmed this limitation. Human explicitly requested desktop completion and an honest pending mobile gate.                                                                                                                                                                                                                       |

## Gates

| Gate                               | Actual result                                                                                                           |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| npm run test:invoices              | 73/73 pass, zero failures or skips                                                                                      |
| npm run test:contracts             | 33/33 pass, zero failures or skips                                                                                      |
| npm run smoke:invoice-replacements | 7/7 checks pass against the actual built app and scheduled Worker; final clean exit                                     |
| npm run build                      | Pass after Layout correction; sandbox denied external Wrangler log writes, without failing the build                    |
| npx astro check                    | Zero errors, zero warnings, five SSR API deprecation hints                                                              |
| npm run lint                       | Zero errors; six existing non-blocking warnings; dashboard contract check passes                                        |
| git diff --check                   | Pass                                                                                                                    |
| HTTP deliberate-break              | Wrong successor redirect failed the new assertion; unconditional staged-source restoration passed 14/14 HTTP tests      |
| Persistence deliberate-break       | Wrong copied amount failed the snapshot assertion; unconditional disposable-function restoration passed the scoped test |

## Findings

### F1 — Mobile viewport verification remains pending

- **Severity:** WARNING
- **Impact:** MEDIUM — requires an environment with supported viewport control or a human check
- **Dimension:** Success Criteria
- **Location:** plan.md Progress 3.3
- **Detail:** Desktop checks passed, but the combined desktop/mobile gate is incomplete. No supported Browser resize operation exists in this environment. No private runtime, DevTools or CSS-width substitute was used to claim mobile evidence.
- **Required follow-up:** Verify review, Back, confirmation, history links, long identifiers, focus and replacement edit/regeneration navigation at a genuine 390 × 844 viewport.
- **Decision:** PENDING. Human explicitly requested retaining this gap. Progress 3.3 remains unchecked; the roadmap is not marked done or archived.

### F2 — Named confirmation input shadows the form action property

- **Severity:** WARNING
- **Impact:** LOW
- **Dimension:** Safety & Quality
- **Location:** src/layouts/Layout.astro submit listener
- **Detail:** The hidden confirmation input named action shadows form.action, so the existing signout listener attempted to parse a form control as a URL and threw during confirmation submission.
- **Fix:** Resolve form.getAttribute("action") against window.location.href.
- **Decision:** FIXED. Rebuilt and repeated desktop keyboard submission/history flow; no error from the rebuilt fixture origin. Existing draft tests and full regression gates pass.

### F3 — Smoke fixture cleanup could prevent harness shutdown

- **Severity:** WARNING
- **Impact:** LOW
- **Dimension:** Safety & Quality
- **Location:** scripts/smoke-invoice-replacements.mjs finally block
- **Detail:** An assertion during fixture cleanup could skip closure of the built test harnesses.
- **Fix:** Close all harnesses in an inner finally using settled promises, so each shutdown is attempted.
- **Decision:** FIXED. Final built smoke passed all seven checks, deleted fixtures and exited successfully.

## Limits and final judgment

No unresolved implementation defect was identified in the reviewed scope. Mobile verification remains a real validation gap, so this review does not claim complete plan acceptance. No remote CI, hosted migration, deployment or provider review was run. Existing retained containers and main-checkout files were not reset or edited. Local commit/worktree state is reported separately after committing the verified files.
