# Phase 2 execution evidence

## Authorization and limits

The human authorized implementation of the reviewed plan on 2026-12-13, including both existing persistence cases, successful-build/valid-SQL deliberate breaks, exact restoration, full gates and implementation review. Work remains local to the worker branch. No main integration, canonical-guide edit, archive write, publication, CI enforcement, hosted/retained write or real email is authorized. The planning-only statements in the original research and plan review describe their earlier phase.

## Phase 1 — owned infrastructure and feasibility

- Fresh backend used the unchanged reviewed `tests/e2e/local-stack.mjs` and existing migrations. All four disposable containers and the network carry this session's ownership label; gateway binds only to loopback port 55341. The retained development stack was inventoried but not used or reset.
- Direct SQL used a nonsecret session-temp config naming the same owned project. The probe checked all peer labels/network IDs/API binding before fixture writes, then found its API-created authenticated actor in the DB before DDL. Root runtime-file hashes stayed unchanged.
- The temporary sequence control observed `last_value=1,is_called=false` before a transaction and `last_value=1,is_called=true` after `nextval` followed by rollback. This proves why call state, rather than the default value alone, is required.
- The raw observer detected deliberate transactional perturbations to current contract, composite history terms and invoice fields. Each perturbation rolled back and the original raw state matched again.
- A UUID-gated BEFORE INSERT trigger allowed a different approved fixture to be replaced without touching the witness. An invalid-revision call left the witness untouched. A valid reviewed call reached the trigger after cancellation status/revision/actor/time were visible, advanced the witness, raised handled `check_violation`, returned invalid and left the complete target contract/history/invoice state exact, with zero successors.
- Trigger, function and sequences were removed in cleanup and catalog absence was asserted. Owned invoices/contracts/accounts were deleted. No permission grants, disabled constraints or production fault hook were needed.
- The two unchanged existing cases ran green before edits: 2 passed, 0 failed, 0 skipped. The existing compiler passed. These are selected baseline results, not a full-suite result.
- Fixture matrix and ownership evidence were reviewed serially by the author. No independent approval is implied. Original function definition, owner, ACL/config and SHA256 were captured in system temp before mutation work.

## Execution status

All three authorized phases completed locally. The canonical guide remains unchanged; the bounded closure text below is a proposal for a separately authorized integration. Full implementation review uses two serial author lenses, with no independent/native/provider approval.

## Phase 2 — Strengthened existing cases

The existing two cases pass with the real C → edited/approved A → amended current B sequence. Eleven explicit business values are authored before writes, including exact decimal strings, optional null differences and monthly/annual cycles. Raw observations retain complete contract/history/sibling records, original approval attribution, cancellation bounds, successor identity/linkage and no-orphan cardinality. Existing retry, read-only, regeneration and scheduler assertions remain in place. The rollback case separately rejects a negative revision without witness advancement, then requires positive post-cancellation witness advancement and exact full-state equality before teardown. Its UUID-specific DDL is removed in finally and absence is asserted.

The focused run passed 2/2 with no skips. Syntax, scoped ESLint and the existing TypeScript compiler passed. Author serial review checked literal-oracle independence, raw decimal preservation, same-fixture amendment, error checks, actor attribution, exact related-state boundaries and cleanup. No independent reviewer approval is claimed. Phase 1 commit: cee5098.

## Phase 3 — Valid SQL regression sensitivity

Both mutations changed only `public.cancel_and_replace_invoice(uuid,integer)` on the ownership-checked disposable DB. Each `CREATE OR REPLACE FUNCTION` applied successfully, changed the definition digest and retained the signature, owner, ACL, security-definer flag and search path. The source migration was never edited. Each experiment used unconditional `finally` restoration, exact metadata comparison and a new fixture for the restored green run.

| Mutation | Valid broken behavior                                                                                         | Intended failure                                                                                                        | Restored result                                     |
| -------- | ------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| R1       | Copy the current contract B's eleven business fields into the successor, retaining original period/linkage    | `Replacement must copy approved business snapshot A, not current B: customer_name`; exit 1                              | Original definition/metadata exact; case passed 1/1 |
| R4       | Retain cancellation outside an inner insert exception block, returning invalid when successor insertion fails | Positive post-cancellation witness passed; `Failed replacement must preserve the complete fixture state` failed; exit 1 | Original definition/metadata exact; case passed 1/1 |

SHA256 values:

- Original/restored DB definition: `86eca4348aff1579871dab1ba02b19c8a3a00e07b141dd8417f0e904dbaee4c9`.
- R1 valid mutant definition: `9fe4007d943ba69b6906588f790ac0da4a61cd3201fd651286cede3ce9350898`.
- R4 valid mutant definition: `bb4e72ffc9ff0941eb84df573fe1105c39b49057a9a32aa990904ec1c7693a92`.
- Unchanged production migration `supabase/migrations/20261206000100_invoice_replacement.sql`: `b64855fbcddf7ad9200d11211dbd4d6989e3c5581fb9372a370198a4f89ded9d`.

The sequence's legitimate nontransactional call state is outside the business snapshot. It proves execution, not persisted business mutation. Complete business equality and no successor are checked before trigger removal or fixture cleanup. Neither red run failed a setup/cleanup hook; neither invalid DDL nor a prevalidation rejection counted as sensitivity.

## Regression gates and transparent execution adaptations

All final gates below passed on the same committed test code. No assertions, retries, skips or package scripts were changed to obtain green.

| Gate                                                               | Actual final result                                                                          |
| ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| Existing TypeScript test compiler; changed-file syntax/ESLint      | Passed                                                                                       |
| `npm run test:invoices`                                            | 94 passed, 0 failed, 0 skipped; repeated 94/94 after the final disposable runtime correction |
| `npm run test:contracts`                                           | 35 passed, 0 failed, 0 skipped                                                               |
| `npm run smoke:invoice-replacements` against the built application | 7 checks passed; its harnesses were disposed                                                 |
| `npx astro check`                                                  | 0 errors, 0 warnings, 7 existing hints                                                       |
| `npm run lint`                                                     | 0 errors, 6 existing Astro style warnings                                                    |
| `npm run build`                                                    | Passed                                                                                       |
| Final selected two cases after full regression/smoke               | 2 passed, 0 failed, 0 skipped; fresh clean fixtures                                          |

Three setup diagnostics were retained in system temp, not hidden:

1. Node's environment-file plus `--run` launcher did not supply the child script's credentials. The initial invoice launch stopped before persistence setup. The corrected temporary launcher called `process.loadEnvFile('.env.e2e')`, the existing ownership guard, and the unchanged npm script with that explicit environment. No root runtime file changed.
2. The unchanged 103-contract dispatcher case exposed Kong's small default upstream-header buffer: its large PostgREST response header produced `upstream sent too big header`. Only the owned gateway's live nginx config was adjusted to `proxy_buffer_size 16k` and `proxy_buffers 8 16k` in its proxy location. `nginx -t` passed before reload. Routes, authentication and database settings remained unchanged; the same full suite then passed. This temporary container config was removed with the stack.
3. The existing contract smoke-binding guard rejected tokens before reaching its fake application because this minimal disposable Auth setup omitted `iss`. An owned synthetic-account check confirmed the missing claim. Only the owned Auth container was recreated, retaining its image/environment/network/security settings and adding `GOTRUE_JWT_ISSUER=http://127.0.0.1:55341/auth/v1`. The issued claim then matched, and the unchanged binding test/full contract suite passed. This is the documented [Supabase Auth issuer setting](https://github.com/supabase/supabase/blob/master/docker/CONFIG.md), not a guard bypass. Signup stayed disabled, SMTP stayed unusable, and no mail was sent.

For reproduction, first create the empty session-labelled backend with the unchanged local-stack helper, verify all four container/network labels and exact loopback binding through `adminClient()`, and apply these two disposable runtime corrections before full gates. Explicitly load `.env.e2e` into each child process. Set `INVOICE_TEST_DISPOSABLE=1`, point `INVOICE_TEST_SUPABASE_CONFIG` to a system-temp config with `project_id = "10devs-4-e2e"`, and retain API-created actor binding before SQL. The built smoke additionally requires `INVOICE_REPLACEMENT_SMOKE_DISPOSABLE=1` and `INVOICE_REPLACEMENT_TEST_PROJECT=10devs-4-e2e`. Never use the retained project config, replace root `.env`/`.dev.vars`, or reset a retained database. The test file alone is not the ownership preflight.

## Cookbook and ledger proposal only

Proposed future cookbook §6.2 recipe: use the existing two named replacement cases; author distinguishable C/A/B fixture literals before writes; inspect complete raw current contract, ordered typed history and own invoices with UTC and exact numeric text; preserve original approval attribution. Gate a uniquely named insertion fault to the fixture UUID. First require visible earlier cancellation/revision/actor/time, then advance a rollback-surviving sequence and raise handled `check_violation`. A negative-revision control must not advance it. Require positive witness, exact full baseline equality and explicit no-successor before teardown. Remove only those fixture DDL objects in `finally`, assert catalog absence, delete only owned fixture data/accounts and verify zero residue. Validate both meaningful SQL mutations and exact restoration independently. Full regression and built smoke remain required.

Proposed future Phase 2 ledger entry: the existing approved-copy case now proves saved approved A survives real amendment to current B and is copied into one linked unapproved successor while original approval attribution, current B, typed history and siblings remain exact. The existing insertion-failure case proves a handled error reached after cancellation's earlier mutation rolls back complete fixture state and leaves no successor. Valid R1/R4 SQL mutations fail the intended assertions, restore exactly and return green. Reused invoice/contract regression and replacement smoke are green. Closure is limited to these named R1/R4 exit obligations, not universal transactional correctness. Existing approval, regeneration, scheduling, first-invoice rollback, retries and UI coverage remain distinct reused evidence.

This proposal is not applied to `context/foundation/test-plan.md`. R1–R6 priorities, Phase 1 closure, browser scenario records, Phase 3 overlap/committed-response-loss work and Phase 4 CI enforcement remain unchanged. No new browser tests or concurrency/timeout-retry coverage were introduced.

## Cleanup and preservation

After the final clean focused run, the DB definition and complete metadata still matched the captured original. Direct counts were zero for contracts, invoices, typed history, Auth users, and all Phase 2 fault/probe triggers/functions/sequences. The ownership-checking helper removed all four owned containers, anonymous DB volume and owned network. No owned service, preview, monitor or background job remains.

Fresh preservation comparison passed all 329 main tracked/untracked file hashes, including 32 archive files; exact main dirty status and raw index digest; root runtime existence/bytes. Main stays `ad4b7f8104fea5a42863a8d4009843408470d0eb`. Unrelated toolkit manifest/AGENTS changes and 26 untracked lesson assets remain. Prior E2E/source/integration branches, E2E evidence and other-worker hook history remain protected. Worker `.dev.vars` remains exact; `.env` remains absent. Generated `.env.e2e` and build/test output are ignored local runtime material, not committed production configuration.

The only code change is `tests/invoices/persistence.test.mjs`; remaining changed files belong to this change's documentation. Research and plan-review results describe their original research-only stage; this execution record supersedes their then-unproven technical gates. See [full implementation review](reviews/impl-review.md) for phase coverage and limitations.
