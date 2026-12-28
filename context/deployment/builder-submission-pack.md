# Builder submission pack

## Scope and live application

Submission scope is **Builder only**. Use the bundled [10XDevs 4.0 certification criteria](../../.agents/skills/10x-idea-check/references/10xdevs-4-certification.md) as the rubric, not the idea-check interview workflow. This pack supports human assessment; it is not course approval.

- **Live CRM sign-in:** https://10-devs.ingart.workers.dev/auth/signin. [Contracts](https://10-devs.ingart.workers.dev/contracts) requires a session; anonymous access correctly returns private/no-store 401. The root URL retains the starter homepage and is not the CRM entry point.
- **Deployed application:** `410797a28126942bf14f6da7b30b9ead732984c5`; Cloudflare Worker `387c61d3-fd66-428b-a613-acf5e6ea03a7`, verified at 100% traffic with both custom fetch and scheduled handlers.
- **Source CI provenance:** saved [Actions run 51426838055](https://github.com/DawidWieckowski/10Devs/actions/runs/51426838055) passed for source `410797a`. This documentation update ran no tests or CI and does not change application bytes. Its local commits are not published; the GitHub copy at the application revision is the earlier pack.
- **Deployment receipt:** [release, recovery, hosted acceptance and scheduled closeout](deploy-status.md#crm-release--27-december-2026), followed by [administrator/provisioning verification](deploy-status.md#administrator-association-and-provisioning-verification--28-december-2026). Private backups, operator identities, credentials and raw provider captures are not submission attachments.

## Core requirement map

| Requirement | Source and verified behavior |
| --- | --- |
| CRUD for at least one resource: invoices | **Create:** [contract-save trigger:45](../../supabase/migrations/20261111000100_first_contract_invoice.sql#L45) and due-period generation. **Read/update:** [getInvoice:87 and editInvoice:100](../../src/lib/invoices/repository.ts#L87), [unapproved edit RPC:4](../../supabase/migrations/20261129000100_invoice_corrections.sql#L4). **Delete/restore:** [set_invoice_deleted:23](../../supabase/migrations/20261223000100_invoice_deletion.sql#L23). Reversible logical deletion accepts only unapproved invoices outside replacement chains. It preserves the period reservation, financial snapshot/history and future billing. Approved/cancelled/chain invoices are protected. Cancellation is not generic deletion, and no physical purge is claimed; domain-appropriate logical deletion remains a reviewer judgment. |
| At least one business-logic function | [cancel_and_replace_invoice:29](../../supabase/migrations/20261206000100_invoice_replacement.sql#L29) locks the approved record, preserves its snapshot and atomically creates a linked successor. The [historical-term dispatcher:190](../../supabase/migrations/20261111000400_contract_amendments.sql#L190) generates due periods and catch-up from the relevant terms. |
| At least one suite proving a test-plan risk | Canonical [R1/R4 closure](../foundation/test-plan.md) maps to `cancellation atomically copies the reviewed approved snapshot and preserves history across retries` ([persistence.test.mjs:1384](../../tests/invoices/persistence.test.mjs#L1384)) and `failed successor insertion rolls cancellation back and preserves the approved snapshot` ([:1524](../../tests/invoices/persistence.test.mjs#L1524)). Independent approved A/current amended B expectations protect financial fields, attribution, history and siblings. A positive post-cancellation witness plus complete raw-state equality/no orphan proves handled rollback; prevalidation rejection does not count. |

Supporting context: [middleware](../../src/middleware.ts), shared employee/admin authorization, [PRD](../foundation/prd.md), [infrastructure](../foundation/infrastructure.md), [roadmap](../foundation/roadmap.md), [user-perspective deletion E2E](../../tests/e2e/deletion-ui.spec.ts#L4), and the [research/plan/execution/review chain](../changes/invoice-deletion/change.md). A separate contract-delete feature is not needed for this minimum if reviewers accept this invoice lifecycle as appropriate CRUD.

## Reviewer journey and access

1. Arrange an approved access option below and follow [README local setup](../../README.md#local-reviewer-setup) if running locally. Use a fresh owned backend with repository migrations and blank telemetry; never reset retained data. For the hosted app, use the live sign-in URL above.
2. A dedicated confirmed synthetic reviewer employee may be provisioned only after separate authorization. Share credentials privately, never in the repository; do not share the owner's account. Employees intentionally share CRM records.
3. Create an owned synthetic contract starting today with a valid end date, then open its saved first invoice. Read the snapshot and edit it while unapproved.
4. Open **Delete invoice**, read the history/billing explanation, and use **Back to invoice** to prove nonmutation. Reopen, confirm, reload, and inspect the same Deleted/read-only invoice through contract history.
5. Open **Restore invoice**, demonstrate Back without mutation, then confirm. The same saved invoice returns to unapproved; its period remained reserved and future billing was not terminated.
6. Optionally demonstrate approval and linked cancellation/replacement on the owned fixture. Approved/cancelled history and chain participants have no deletion action. Use named persistence tests for transaction guarantees rather than screenshots alone; clean only explicitly owned fixtures afterward.

Repository visibility remains **private**, with public access blocked by the previously identified historical PR/cache exposure. This documentation task does not verify or change provider access. Reviewer access still needs a human choice:

- **Private collaborator access:** arrange access for the course reviewers specified in the bundled rubric; no invitations have been sent here.
- **Public repository:** unavailable until the separate historical-object privacy blocker is resolved and visibility is explicitly changed. Do not publish retained private old refs.
- **Reviewer-accepted screenshots:** the rubric permits structure/context/test/CI screenshots as an alternative; obtain acceptance and explain the inability to inspect/run the whole repository.

Provide access → setup → private login → core flow → named evidence. No reviewer account, access invitation or submission form was created by this documentation task. Confirm the current 4.0 form and deadline in the official course portal; the exact form is unverified. The public page previously describing 3.0 is not a current 4.0 deadline source. The rubric calls for one considered submission; no form has been submitted. Public URL is explicitly optional in the bundled rubric; introductory cloud wording and logical-delete acceptance remain reviewer judgments, not additional automatic feature requirements.

## Saved verification and provenance

These are saved results, not fresh execution during this documentation task. Historical application SHAs below predate sensitive-data history sanitization; their evidence must be read with the source-byte linkage rather than as CI on this new documentation revision.

| Evidence | Saved result and scope |
| --- | --- |
| Invoice / contract suites | **114/114 / 35/35**, no skips; compiler, lint, Astro check and build passed. See [invoice execution](../changes/invoice-deletion/execution.md). |
| Built replacement/scheduler smoke / E2E | **7/7 / 4/4**, zero retries/skips; owned local fixtures. See the [execution gates](../changes/invoice-deletion/execution.md#4-sensitivity-and-regression-evidence) and [serial review](../changes/invoice-deletion/reviews/impl-review.md). |
| R1/R4 sensitivity | Both valid SQL regressions reached intended business assertions, then exact function/source/metadata restoration and fresh **1/1** green followed each. See [Phase 2 mutation table/digests](../changes/testing-approved-history-atomic-rollback/execution.md#phase-3--valid-sql-regression-sensitivity) and [review](../changes/testing-approved-history-atomic-rollback/reviews/impl-review.md). Current case bodies, fixture/witness helpers and replacement migration match that verified source. |
| Earlier local narrow viewport | **3/3** at `c512c69`: Chromium 390×844, DPR 1, document/body width 390. Includes both Back paths, delete/restore, Tab/Shift+Tab/Enter/Space with focus rings, raw DB equality/reservation, protected states and screenshots. This is emulation, not physical-device/manual panel proof. |
| Final application spacing | `a0b4011` changes only Astro spacing from tested `c512c69`. The built route's actual DOM was separately verified at 390×844 for `intact. Future` and restoration spacing; this was not another full real-DB regression run. |
| Hosted release and recovery | Source `410797a`, all **9 hosted migrations**. Private backup restoration and six-migration rehearsal passed before production SQL; these are a local recovery proof, not a verified provider-managed PITR point. Source-preserving build/lint/Astro/upload checks passed. |
| Hosted core acceptance | **12/12**, actual deployed UI/API: sign-in, contract/invoice creation/read/correction/regeneration, approval, amendment-safe replacement/history, employee provisioning/access, deletion and restoration. Genuine Chromium **390×844**, document/body width 390, confirmation Back nonmutation, Enter/Space activation, deleted read-only history and saved snapshot equality; synthetic screenshot inspected. |
| Real scheduled reservation | **28 December 2026, 14:30 CET**: actual five-minute invocation outcome `ok`, inserted **0**, parse errors **0**. Deleted invoice full saved state/period reservation remained exact. This observed tick does not simulate future periods or prove exactly-once transport. Registered fixtures were cleaned; closeout counts were business/history 0 and Auth users 1. |
| Later administrator/provisioning | Sole confirmed existing account assigned trusted `app_metadata.crm_role=administrator`, identity omitted. **7 deployed checks passed:** actual UI/API 303 creation of confirmed employee; employee login/shared CRM; duplicate 409 without password overwrite; employee page/API 403; anonymous page/API 401; owner metadata/identities and business/history preservation. Two registered test accounts removed, owned residue 0, Auth users 1. No owner password/hash was read or changed; owner browser login was **not tested**. Existing owner sessions may need refresh or sign-out/sign-in. |

Persistence-test SHA-256: `968a882d43ee18aac4afc2d86b03b540102e2e7c1a07f9fec0df10cfef0de5da`; deletion-migration SHA-256: `63b2cc9e540ea03dfb28ba0fcbf006f959c908d7413952673a5ea144d8971929`, matching saved receipts. Private mobile/provisioning captures are not portable repository attachments; arrange sanitized copies only through an approved channel. Earlier interrupted/denied redundant checks are not additional passing evidence; their qualifications remain in the linked execution records.

## Limits and remaining human decisions

- Select reviewer repository/access and a separately authorized dedicated demo-account route; verify the current 4.0 submission form/deadline and acceptance of financial logical deletion. Builder is the selected badge scope; no submission or course approval is claimed.
- Production Sentry is **off** with a blank DSN; no production delivery or source-map upload is claimed. Provider-managed PITR/restore-point availability remains unverified despite the completed local recovery proof.
- Phase 3 remains paused at `14bef80`, **5/12**, independently of the Builder minimum. No blocked retry occurred. Reviews were serial author reviews, not independent/native/provider approval.
- Saved local execution used Node 24.22.0 versus CI Node 22. The [saved dependency comparison](../changes/sentry-astro-cloudflare-setup/execution.md#bounded-dependency-advisory-comparison-2026-12-21) reported 23 inherited advisory-bearing packages (5 high, 2 critical); compatibility/runtime exploitability were not assessed, and no fresh audit or dependency change occurred here.
- These docs-only commits change neither deployed application bytes nor provider state. No fresh tests, CI, provider queries, account changes, Git push, visibility change or deployment occurred while preparing this update.
