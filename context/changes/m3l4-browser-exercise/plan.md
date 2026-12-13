# M3L4 browser exercise

Approved scope: local-only copy-draft UI and replacement UI. Baseline is local main `7dc8bd730fb3c535aa10d3fc813af4212ddda840`. This worker-only addition does not amend the canonical main guide or migrate R1–R6 proofs. R1/R4 remain persistence integration, R2 concurrency integration, R3/R5 HTTP plus persistence, and R6 response/bundle/log checks.

## Browser risks and independent oracles

| Risk           | Why a browser is required                                                                                                                                                       | Observable protection                                                                                                                                                                                                                      |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| copy-draft-ui  | React hydration, browser tab storage, navigation/reload, SSR defaults, and actual account switching interact. A storage-function test cannot establish rendered-field recovery. | Edited customer, multiline address, amount and start date survive a real reload. Ordinary creation and another source keep distinct visible values. Signing out and switching users in the same tab cannot restore the first user's draft. |
| replacement-ui | Rendered review controls, navigation, real form submission and history links compose across auth, SSR routing, API and database.                                                | Back leaves the visible approved invoice; confirmation reaches an editable unapproved successor; predecessor/successor links resolve both ways; cancelled history remains visibly read-only after reload.                                  |

No database snapshot equality, rollback injection, overlap, committed-response-loss, provider internals, generated types or cosmetic snapshots are asserted here. Those belong to existing cheaper layers or later phases.

## PLAN: live observations and derived scenarios

Explored the actual built app in the Orchestrator Browser panel on 2026-12-13. Working snapshots were returned by `ao browser batch`; transient credentials and records stayed local.

- Revision 1: sign-in exposes Email, Password, Sign in. Revision 2: successful sign-in reaches Dashboard.
- Revision 3: Copy contract exposes Customer name, Postal address, Amount per invoice (PLN), labelled Start date and End date, Save copied contract, Cancel copy, and a source link. Source defaults are rendered and start date is blank.
- Revision 4: editing a hydrated customer field yields `Draft saved in this tab.`
- Revision 5: re-opening the copy in the same tab yields `Draft restored from this tab.` and the edited customer field.
- Revisions 6–7: ordinary creation is blank; source B shows source B values, not edited source A values.
- Revisions 8–10: source detail links to First invoice → Open invoice → Review approval → Confirm approval.
- Revisions 11–12: replacement review exposes Back to invoice, Confirm cancellation and replacement, and Cancel. Back returns to the approved invoice.
- Revision 13: confirmation navigates to a different invoice with View cancelled predecessor, Review approval, Edit invoice, and Preview regeneration.
- Revision 14: predecessor shows Open replacement invoice and no edit/replacement controls.

Derived seed: establish ordinary draft → open source A through Copy contract → edit several field types after hydration → reload → assert exact edited values and restored status → inspect source B and ordinary form → return to A → sign out and sign in as another employee in the same tab → assert original source defaults and blank ordinary form. No copied contract is submitted.

Derived second scenario: own source → First invoice → approve through review → replacement review checks saved customer and warning → Back → approved detail → review → confirm once → distinct editable successor → predecessor → reload → cancelled/read-only page → successor through history link.

## Four seed patterns

1. Role-based locators: user-facing roles/names and labels; no CSS/XPath/DOM-structure user locators. The isolated Astro hydration helper uses its lifecycle marker only for readiness.
2. Test independence: fresh contexts, unique UUID markers, own source records, separate replacement account, and unconditional asserted fixture cleanup. UI sign-out does not revoke the replacement test's account.
3. Wait for state, not time: hydration signal, web-first value/status/URL assertions; no arbitrary sleep. No automatic retry of data-creating actions.
4. Risk-tied assertions: exact edited field values after `page.reload()`, source/ordinary/user isolation. A reset to SSR defaults fails the customer assertion, even if the page title and route remain correct.

## Five named anti-pattern review

| Name             | Concrete review/correction                                                                                                                                                                                      |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Naive assertion  | Replaced generic navigation-success thinking with exact field recovery and visible invoice states, real traversals and action absence. The second spec asserts review customer and warning, not just a heading. |
| Brittle selector | Accessible exact names and a named First invoice region replace structural selectors; no positional `.first()`/`.nth()` shortcuts.                                                                              |
| Shared state     | Each spec owns unique sources; replacement uses a separately saved account session. No spec consumes records created by the other.                                                                              |
| Hardcoded wait   | Hydration readiness and web-first URL/value/text assertions replace timing guesses.                                                                                                                             |
| No cleanup       | Fixture `finally` deletes invoices and sources and checks both errors and row absence. Global teardown covers partially registered sources and removes only per-run accounts.                                   |

## Verification gates

Concrete review corrections: **Naive assertion** — an initial count of duplicate customer/policy text was a brittle proxy for the displayed customer; distinct fixture policy text now permits an exact visible-customer assertion. **Shared state** — selecting an account by words in the test title was implicit coupling; an explicit `accountIndex` fixture option now selects replacement's independent session. No structural selectors, hardcoded waits, swallowed cleanup failures, retries or skips remain.

Executed sensitivity evidence:

- Initial cold seed failed only because the planned sign-out destination was wrong. The actual route redirects to `/`; correcting that navigation expectation preserved every draft-value/isolation assertion. Both UI scenarios then passed with auth setup (3/3).
- Copy production mutant changed only the recovery call in `ContractForm.tsx` to treat the page as a server error, preventing saved-draft recovery. Its separate production build passed. The intended `toHaveValue` assertion after reload expected the unique `-edited` customer but received the source `-A` default. Source bytes restored unconditionally in `finally`; SHA256 `2F13F8CD7C4567ACC9AEC8C9A67F9C18A1A00EB716997AA1E7625C4451E97ED8` matched; restored single-spec run passed (2/2 including auth setup).
- Replacement production mutant changed the predecessor link's route from `/invoices/<id>` to `/contracts/<id>`. Its separate production build passed. The intended `toHaveURL` assertion after clicking View cancelled predecessor expected the original invoice URL but received the wrong contract URL. Source bytes restored unconditionally in `finally`; SHA256 `9422AEFD920EE56F2A6A2117B375770030993AD03C2841304B12E51C2F0800CE` matched; restored single-spec run passed (2/2 including auth setup).
- These were stable, wrong-business-value matcher failures, not compiler, configuration, login, hydration or generic action-timeout failures. No mutant remains. Asserted teardown ran on red and green; a direct owned-database residue check returned contracts=0, invoices=0, users=0 after the red experiments.

- Build and cold seed green.
- Production-behavior mutant builds successfully and fails the intended business assertion.
- Restore exact original source bytes and SHA256 in `finally`; green after restoration.
- Two consecutive exact `npx playwright test` commands on identical final source/configuration/fixture definitions; both green without retries or skips.
- Review final diff and preservation snapshot, record results and limitations, stop owned services.

## Progress

- [x] Approved worker-only browser risk selection and live PLAN observations.
- [x] Installer, isolated local stack, auth/config/fixture implementation.
- [x] Cold seed and second spec green.
- [x] Production mutant red and exact restoration green.
- [x] Two final consecutive full-suite green runs.
- [x] Final review, preservation verification and owned-service cleanup.

## Final results

Two consecutive exact `npx playwright test` runs used identical source, package lock, configuration, fixture definitions and runtime-binding hashes (zero changed hashes). Run 1: 3 passed in 18.1 seconds, 15:38:47–15:39:06 Europe/Warsaw on 2026-12-13. Run 2: 3 passed in 15.4 seconds, 15:39:06–15:39:23. Each run created fresh synthetic users and per-test records, signed in through the UI setup project, and cleaned up. No retries/skips or weakened business assertions. The three tests are one authentication setup and two browser scenarios.

Final Astro check: 105 files, zero errors/warnings, seven existing SDK deprecation hints. Scoped ESLint passed. Repository lint and dashboard contract check passed; repository lint retained six existing warnings. Builds passed separately for both mutants and within every cold-server suite.

After the final run, direct database checks returned contracts=0, invoices=0 and users=0. The ownership-checked stop helper removed all four owned containers and the network; no preview listener remained on port 4321. Production source has no diff. All 61 original main-file hashes, original status and index hash matched the fresh pre-work snapshot; main stayed at `7dc8bd730fb3c535aa10d3fc813af4212ddda840`. The other worker's checkout, hooks and probes were not operated on.

Setup re-entry review found its recorded config/auth/seed/wiring facts already present; no config or seed rewrite was needed. Detect/install/config/seed/wiring/record/handoff are complete. Handoff risk was the separately approved replacement-ui scenario, which is now complete too.

Limits: Chromium desktop only; local Windows Node 24.22.0 rather than CI Node 22. Review was serial author review, not independent approval. This is UI coverage of the approved browser faces, not a new proof of R1–R6 persistence, transaction, concurrency, retry, authorization or privacy obligations. No remote CI, publication, main integration, archive change, deployment or hosted migration occurred. Transient logs, hashes and mutation backups remain in the system temp directory; runtime credentials/auth state are ignored and were never staged.

## Authorized local integration follow-up

The human subsequently authorized review and selective local integration, including only a browser-scenario ledger addendum in the canonical test plan. Native review requires an open PR; publication is prohibited. Review therefore used the explicitly approved serial route and provides no independent, native or provider approval.

Review classified all 55 original commit paths. All installer assets and AGENTS changes are excluded from integration: main already has 25 byte-identical lesson files, differing manifest timestamps, an AGENTS block with additional human text, and untracked rule copies. A blanket merge would collide with protected dirt. The original implementation and review-fix commits remain on their worker branch; the selective integration commit records their provenance. Only scoped setup/tests/package changes, supporting E2E docs and the browser ledger are integrated. The CLI uses its documented `--help` fallback rather than committing another toolkit tree.

Material review findings and fixes:

- Root runtime preservation: the original stack helper wrote `.dev.vars`. It now writes only session-owned `.env.e2e`; `prepare-preview.mjs` writes public-only bindings into generated `dist/server/.dev.vars` after the build. Existing root `.env` and `.dev.vars` stay byte-identical.
- Partial startup cleanup: cleanup now tolerates missing containers, verifies all present container/network ownership before deletion, and runs on startup failure. A controlled occupied-port failure on 55341 left zero owned containers/networks.
- Target/network guards: refuse missing session identity, hosted/non-root/credential-bearing URLs, wrong gateway binding, missing labels or disconnected peers. All four container labels, running states and network IDs must match the labelled network. Direct checks accepted the valid network, rejected hosted/wrong-port/non-root targets, rejected a deliberately disconnected owned Auth peer, and accepted it again after unconditional reconnection.
- Unfinished account cleanup: global setup refuses to overwrite an existing account registry, preserving recovery information after interruption.
- Project conventions: `tests/e2e/quality-rules.md` carries the project-owned appendix without changing main's existing untracked skill-rule files. The explicit local integration authorization supersedes the earlier exercise-only integration restriction.

The four seed patterns and five anti-pattern review above remain valid. No business assertion was weakened. The two production-behavior mutation experiments are repeated after the preview-binding change, with earlier evidence retained. Final integrated run results and exact main SHA are recorded in the consolidated session evidence report.
