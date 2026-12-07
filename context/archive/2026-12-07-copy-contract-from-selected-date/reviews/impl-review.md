<!-- IMPL-REVIEW-REPORT -->
# Implementation Review: Copy contract from selected date

- **Plan**: context/changes/copy-contract-from-selected-date/plan.md
- **Scope**: Full plan, including the incomplete Phase 3 verification gates
- **Reviewed phases**: 1, 2, 3
- **Date**: 2026-12-07
- **Verdict**: APPROVED
- **Findings**: 0 critical, 0 unresolved warnings, 0 observations; one resolved verification warning
- **Method**: Serial self-review of plan drift, safety, architecture, existing patterns and verification evidence. This is not independent approval. The native reviewer requires an open PR, while this work is explicitly local-only.

## Verdicts

| Dimension | Verdict |
| --- | --- |
| Plan Adherence | PASS |
| Scope Discipline | PASS |
| Safety & Quality | PASS |
| Architecture | PASS |
| Pattern Consistency | PASS |
| Success Criteria | PASS |

## Findings

### F1 — Genuine mobile workflow remains unverified after environment restart

- **Severity**: WARNING
- **Impact**: MEDIUM — the missing evidence requires a genuine viewport and an actual browser run.
- **Dimension**: Success Criteria
- **Location**: plan.md, Progress 3.4 and 3.5
- **Detail**: Progress is 7/9. The recovered t1 screenshot is 1920×1080; the previous human-configured mobile tab did not survive. No mobile pass is inferred from old screenshots or responsive CSS. Supported DevTools is open on the live S-09 tab at http://127.0.0.1:58962/auth/signin. The CLI has no viewport-setting command, and denied native application control is not bypassed.
- **Fix**: Set DevTools device toolbar to Responsive 390×844, then complete the actual mobile seed, invalid-date/error, Cancel/Back, ordinary-draft isolation, refresh, edited save, keyboard focus, long-identifier/overflow and original-immutability checks. Refresh this review and close the final gates only after observing those results.
- **Decision**: RESOLVED — The human restored Responsive 390×844, and the complete actual mobile workflow passed as recorded below.

## Requirement and implementation evidence

| Requirement | Evidence |
| --- | --- |
| FR-010: copy current saved fields and choose a start date | copyContractForm uses current amendment-form fields, deliberately blanks start date, retains editable end date and supplies a fresh submission UUID. The copy page explains retained end date and no automatic date shift. Unit tests and the built smoke cover an amended source at revision 1. |
| Edit and save a separate contract | The source-specific POST delegates the established createContract flow. Database identity is generated independently, revision starts at zero, and attribution comes from authenticated identity. Persistence and smoke assert edited exact fields and distinct IDs. |
| Original contract, historical terms and invoices remain unchanged | The built smoke compares raw serialized database snapshots containing source contract, ordered history and invoices, including an approved original invoice, before and after preparation, invalid requests, copies and scheduled runs. |
| Independent automatic invoicing | Real built-runtime scheduled events verify monthly/semiannual/annual inclusive schedules (13/3/2), equal-bound dates, future pending state and no duplicate scheduled invoices. |
| Authentication, authorization and safe invalid input | Existing protected CRM middleware covers the new routes. The helper rejects anonymous identity, foreign Origin, missing/invalid source, source submission reuse (including uppercase) and injected immutable fields. Existing validation handles calendar dates, ordering and exact amounts. All authenticated employees retain shared CRM access. |
| Retry and concurrent submission safety | Concurrent identical copy submissions resolve to one independent contract; repeated identical submission returns it, and changed retry returns 409. Existing initial-term matching preserves retry semantics after amendments. |
| Draft isolation and cleanup | Scoped draft tests cover ordinary/two-source/user isolation, refresh with the same retry UUID, Cancel clearing only one scope and successful-save cleanup matching submission identity. Existing user-switch/signout clearing remains intact. |
| Desktop workflow | Actual prior desktop run on unchanged production c28f223 verified current seed, ordinary draft isolation, invalid date without writes, Cancel without writes, refresh restoration, edited 55.66 PLN save, distinct detail/invoice, and unchanged raw original/history/invoices. Browser page errors were empty. |
| Mobile workflow | Passed after human restored Responsive 390×844. Supported screenshots are 509×1101 at display scale. Current-field seed isolation, required-date feedback, no-write Cancel/Back, draft refresh and successful-save cleanup passed. The edited copy has distinct identity, 77.88 PLN, Semiannual cycle, start=end 2020-03-31 and one unapproved first invoice due that date. Raw original/history/invoices remained unchanged; count increased only once from five to six. |

## Automated verification

- Existing isolated regression evidence: contracts 35/35, invoices 73/73, employee unit 7/7 and administrator built smoke six groups passed. Production source has not changed since those runs.
- Recovery rerun on the session-labelled employee-s09 stack: dedicated built copy smoke four groups passed; copy/draft unit tests 11/11 passed.
- Phase 3 failure-sensitivity check: temporarily corrupting the copied amount to 1.00 made the new focused persistence test fail against expected 1200.00. Exact source was restored unconditionally, confirmed with an empty source diff, and the focused persistence test passed. The transient break is not part of the change.
- Current lint: zero errors and six pre-existing warnings; dashboard contract check: zero matches.
- Current Astro check: zero errors, zero warnings and seven deprecation hints. The additional hint is the test harness's existing-style deprecated cookie adapter signature, not production behavior. Wrangler also reported a sandbox log-path write denial; diagnostics still completed successfully.
- Phase 2 build passed; the recovered built-runtime smoke exercises that unchanged production build. No new schema migration is introduced by this slice.

## Drift and recovery accounting

All production changes map to the reviewed plan: pure copy boundary, source-specific routes, copy entry point, existing form integration, scoped draft storage and local type declarations. Footer wrapping is a minimal shared-form adjustment for the planned responsive actions. Test-only fixture corrections use a Date scheduled-time argument, amend through validated HTTP normalization and extract textarea values; no immutability assertion was removed or weakened.

The environment restart stopped all local services and erased the disposable S-09 database schema. Only existing session-owned employee-s09 services were restarted, committed migrations were replayed there and a fresh browser fixture was generated. Retained stacks, the main checkout, authoritative roadmap and immutable S-07/S-08 archives were not modified. The live preview and owned fixture remain available for the human's viewport setup.

## Resolved mobile verification

The live t1 viewport was preserved throughout the run. Temporary screenshots mobile-ready.png, mobile-copy-long-top.png and mobile-keyboard-focus.png were visually inspected: long policy/account identifiers wrap, controls and footer fit, and keyboard navigation produces a visible focus ring on Save. Supported tab-focus recovery followed an input transport timeout; no browser restart, private runtime access or source workaround was used. Blank start returned the expected error while retaining edited values. Cancel and Back created nothing. Ordinary draft marker and 88.99 amount survived both Cancel and successful copy save; fresh copy preparation reset to current source 99.99 Annual with blank start. Refresh retained edited fields and chosen date; automated draft tests separately prove retry UUID retention. Saved mobile copy 18e84b5e-4d70-428c-b06c-94dada9b6a67 and its invoice ee8bda34-3950-4fb5-b35d-b8ed79f35388 were observed through the rendered app. Page errors were empty. The brief pending state was not reliably captured; existing pending guard code plus real concurrent/repeated-submit smoke provides that protection evidence. No product defect was found. All nine Progress gates are now verified; the final review remains explicitly serial, without independent approval. Preview http://127.0.0.1:58962 remains open on saved-copy detail.
