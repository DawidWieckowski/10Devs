# Approved history and atomic replacement rollback implementation plan

## Overview

Implement the smallest persistence-only extension for canonical Phase 2/R1/R4: strengthen the existing successful replacement and successor-failure cases. Reuse approval, regeneration, historical scheduling, access, smoke and UI coverage. The human subsequently authorized local execution on 2026-12-13. Main integration, canonical-guide updates and publication remain prohibited; execution evidence is recorded in `execution.md`.

## Current State Analysis

Research baseline is local main `ad4b7f8104fea5a42863a8d4009843408470d0eb`. `tests/invoices/persistence.test.mjs:1091` already checks saved approved copying, original attribution, related history, retries and scheduling. Its :1208 case already forces a real successor insert failure and observes original-row equality. Do not duplicate either case. The narrow gaps are a same-fixture real amendment with independently authored approved/current vectors, a positive post-update failure witness, and a complete raw fixture-state rollback oracle. See [research.md](research.md) for precise coverage limits and source anchors.

## Desired End State

After separately authorized implementation, the existing replacement case proves that approved snapshot A survives amendment to current contract B and is copied into the successor. The existing failure case proves that an insertion error reached after cancellation's earlier mutation returns the complete fixture business state to its baseline, with no successor/orphan. Each proof detects a meaningful valid SQL regression and returns green after exact restoration. Canonical Phase 2 closure is bounded to these named R1/R4 obligations plus explicitly reused regressions; it is not a universal history or transaction certification.

### Key Discoveries

- Domain authority: approved saved copy was the human's S-07 choice, not a planner inference (`context/archive/2026-12-06-cancel-and-replace-approved-invoice/plan.md:17`, `:103`). Current-contract regeneration remains a different S-05 operation (`context/archive/2026-11-29-correct-unapproved-invoice/plan.md:37`, `:57`).
- Real ordering: `cancel_and_replace_invoice` locks at replacement migration :39, updates cancellation at :49 and attempts successor insert at :51, inside the exception boundary at :61–63.
- Real amendment: amendment migration :89–106 updates current contract and appends effective-next-day history; it does not rewrite a saved invoice.
- Reuse direct SQL transport `invoiceSql` (:522), but leave `contractAndHistory` (:554) and existing consumers compatible. Add only a local raw observer for the new assertions.

## What We're NOT Doing

No production source/RPC behavior changes, production fault flags, framework installation, new migration, hosted/retained writes, browser/E2E additions, CI enforcement, archive writes, publishing or main integration. Do not broaden Phase 3 overlap or committed-response-loss retries; retain existing cases as regressions without claiming they close those risks. Generated-type/provider-internals/cosmetic tests remain excluded. Canonical-guide changes remain proposals in execution docs only.

## Implementation Approach

Change one existing test file, preserve its established cases, and reuse reviewed disposable infrastructure. Keep auth, SDK, RPC, constraints and transaction semantics real. Derive business expectations from the accepted domain contract and fixed fixture inputs before generated outputs. Use raw SQL observations for exact persisted comparisons; use generated IDs/timestamps only after checking the fixture's authored business values.

## Critical Implementation Details

### Independent fixture and oracle

Author C (creation), A (manual approved snapshot) and B (amended current contract) before invoking writes. Use valid synthetic values, exact decimal strings and distinct employee A/B identities. A explicitly covers the nine manually editable fields; its cycle comes from C because direct correction cannot change cycle. B changes mutable snapshot values, including annual versus monthly cycle and optional values becoming null; currency remains PLN. Do not invent a currency or direct-cycle edit to manufacture differences.

| Component                                | Approved A                                                     | Amended B / expected rule                                                                                              |
| ---------------------------------------- | -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Customer/address/category/subject/policy | Explicit distinguishable approved literals                     | Different explicit current-contract literals                                                                           |
| Email/phone/tax ID                       | Valid synthetic non-null literals                              | Null, to catch omitted/null-copy errors                                                                                |
| Amount                                   | Exact `0.01`                                                   | Exact `45.67`; C uses a third distinct amount                                                                          |
| Cycle/currency                           | C's monthly / PLN                                              | Annual / PLN; shared currency is an invariant, not a differentiator                                                    |
| Identity and period                      | Captured created invoice ID, contract, due date, creation time | Amendment preserves invoice identity; successor gets a new ID with the original contract/due date and predecessor link |
| Attribution                              | Approve as employee A, capture validated server approval time  | Cancel as employee B; original approval actor/time stay exact, successor approval/cancellation metadata start null     |

Use the existing historical fixture dates and a known sibling due period, not a new scheduling policy. Assert the fixture's exact own due-date set; do not infer a global dispatcher count when other suite fixtures exist. Timeline: create C → manually correct to A → approve A → amend current contract to B → verify approved A and capture baseline → cancel/replace as B. Invoice and contract revisions are separate; an amendment does not advance the invoice revision.

The raw baseline includes the complete current contract row, ordered `contract_history.revisions` rows including composite terms, the complete own-contract invoice set, and rows linking to the target predecessor. Fix the observer timezone and ordering, preserve decimal text without JSON-number conversion, and do not drop metadata fields to make equality pass. Query errors and missing expected rows fail explicitly. Success permits only the original's status/revision/cancellation actor/time changes plus one independently checked successor; contract/history/siblings stay exact. Bound the new cancellation time by database-clock observations around the call while retaining the original approval time exactly. Rollback permits no business-state difference. Make comparisons before cleanup, never only after an outer rollback or fixture deletion.

### Fault provenance and cleanup

Extend the existing BEFORE INSERT seam, gated to one fixture predecessor and uniquely named objects. The trigger checks that cancellation's status, revision increment and actor/time are already visible, then advances a test-only sequence witness and raises handled `check_violation`. A failed predecessor check must produce a distinct setup failure, not the expected constraint error. Require witness advancement and the complete unchanged baseline after the RPC; `invalid` alone cannot pass.

Sequence rollback behavior and helper permissions are an execution gate, not evidence established by this planning task. Validate a standalone sequence/rollback control first on the fresh target. Observe both `last_value` and `is_called`: the default value alone is not an advance. Require a known false-to-true call state or exactly one increment after explicit priming. With the target trigger installed, a prevalidation-invalid control must leave the witness untouched; the valid reviewed RPC must reach and advance it before the forced constraint error. Keep the witness outside business-state comparisons. Create fixture DDL atomically, register cleanup before invocation and assert removal of the exact trigger/function/sequence plus catalog absence in `finally`, including partial setup. Retain the original assertion diagnostic if cleanup also fails; a cleanup failure invalidates the experiment. No broad trigger, disabled constraints or unverified global cleanup is acceptable.

## Phase 1: Owned disposable setup and baseline reuse

### Changes Required

**Files:** `tests/e2e/local-stack.mjs` (reuse unchanged), `tests/invoices/persistence.test.mjs:77`, `:522`, repository migrations (apply unchanged only to fresh data), session-temp runtime/config files.

**Intent:** Establish a reproducible backend-only target before proposing test changes. Use a fresh session-labelled network/DB/Auth/REST/gateway, empty disposable volumes, current migrations, disabled public signup and synthetic confirmed accounts without mail delivery. Reuse the helper as infrastructure; do not start its browser suite or app preview.

**Contract:** Verify container/network labels, running state and exact loopback API binding before writes. Explicitly load generated `.env.e2e` into the test process without printing secrets, set `INVOICE_TEST_DISPOSABLE=1`, and set `INVOICE_TEST_SUPABASE_CONFIG` to a session-temp config whose `project_id` matches the owned DB container. Never fall back to retained `supabase/config.toml` or alter root `.env`/`.dev.vars`. Existing `invoiceSql` must find the fresh API-created actor in that same DB before DDL. Capture initial function definitions/owner/grants and repository hashes. Run the existing named baseline cases unchanged, and validate raw observer sensitivity plus sequence witness semantics/permissions. Keep accounts/data/setup objects tracked for asserted cleanup; refuse collisions instead of resetting retained data.

### Success Criteria

#### Automated Verification:

- Owned disposable target, full migrations, explicit environment/config binding and API/DB actor identity verified; root runtime preserved.
- Existing selected persistence baselines and observer/witness feasibility controls pass with asserted cleanup.

#### Manual Verification:

- Review fixture matrix and target ownership evidence before test changes.

## Phase 2: Strengthen the two existing persistence cases

### Changes Required

**File:** `tests/invoices/persistence.test.mjs` — existing cases at :1091 and :1208, with narrowly scoped fixture/raw-state/fault helpers near :522–563.

**Intent:** Cover the missing interaction and prove failure provenance without duplicating tests.

**Contract:** In the successful case, add the real approved-A→amended-B sequence and literal business oracle. Verify A survived amendment; original cancelled A/approval history, new unapproved linked A, unchanged B/history/siblings and exact own row identities/cardinality. Retain current stale/retry/read-only/scheduler assertions as regressions; add no new concurrency scenario. Do not derive expected fields from `replacementInvoice`, the returned successor or a production allowlist.

In the existing failure case, use the same distinguishing amendment setup and capture the full baseline after legitimate amendment. Install the targeted post-update witness/failure trigger, invoke the real authenticated replacement RPC, require the handled outcome and positive witness, then compare the raw baseline and explicit successor absence before teardown. Include the original's approval/cancellation/revision metadata and the complete history/invoice set. Preserve the existing first-contract-invoice rollback test unchanged; it covers a different operation. A normal successful replacement after fault removal is already covered by the strengthened success case.

### Success Criteria

#### Automated Verification:

- Strengthened approved-snapshot-after-amendment case passes its independent business and related-state assertions.
- Strengthened insertion-failure case proves post-update witness, exact business-state rollback, no successor and clean teardown.

#### Manual Verification:

- Review assertion paths and failure provenance; no prevalidation or teardown-masked proof accepted.

## Phase 3: Sensitivity, regression gates and bounded closure proposal

### Changes Required

**Files:** Session-temp SQL definition backups/mutation logs; existing persistence/smoke commands; this change's evidence; future `context/foundation/test-plan.md` §6.2 and a scoped Phase 2 ledger only.

**Intent:** Demonstrate that meaningful regressions are caught before proposing closure. No canonical-guide update happens during the present planning task.

**Contract:** On owned disposable SQL only, save exact `pg_get_functiondef` text/hash, signature/owner/grants and unchanged migration-source hashes. Mutant R1 copies current B into the successor while retaining valid identity/linkage; the literal-A assertion must fail. Mutant R4 places cancellation outside an inner insert exception block, catches the forced insert error and returns invalid while leaving cancellation visible; the witness must be reached and full-state equality must fail. Require successful SQL definition creation/validation and preserved call permissions before counting either red result. Do not count invalid DDL, login/setup failure or an unrelated timeout. Restore exact definitions/hashes in `finally`, verify owner/grants/source hashes, clean all mutant fixtures/probes and rerun each restored case with fresh fixtures green. Leave no mutant in source or DB.

Run the existing full `npm run test:invoices` and `npm run test:contracts` with the verified disposable bindings, then build and `npm run smoke:invoice-replacements` with `INVOICE_REPLACEMENT_SMOKE_DISPOSABLE=1` and `INVOICE_REPLACEMENT_TEST_PROJECT` set to the same owned project. This smoke provisions/cleans its own synthetic employees and traverses built routes, correction/regeneration/history and scheduling; do not duplicate it. Preserve any additional repository-mandated gates. Run `npx astro check`, `npm run lint` and `npm run build`. Repeat the focused cases on clean fixtures to expose residue. A filtered run is not evidence that omitted tests passed.

After separately authorized implementation and actual evidence, propose filling cookbook §6.2 with the verified observer/fault/cleanup recipe and appending the named Phase 2 proof/limits to the ledger. Do not rewrite earlier records, R1–R6 priorities, Phase 1 closure, the browser addendum, Phase 3 or Phase 4. Propose Phase 2 completion only against the named exit obligations after sensitivity, full gates, review and zero-residue evidence; keep it pending if a gate is unproved. No universal transactional guarantee or concurrency/retry closure is claimed.

### Success Criteria

#### Automated Verification:

- Both valid SQL mutants fail intended assertions; exact definitions/source hashes restore and focused cases return green.
- Full persistence/regression, built replacement smoke and static/build gates pass; clean target supports a second focused run.
- Cookbook and scoped Phase 2 ledger proposal reconcile actual evidence without changing Phase 3/4 or earlier records.

#### Manual Verification:

- Review bounded closure and remaining limits; all owned fixtures/probes/services are cleaned.

## Testing Strategy

Reuse the exact cases and limits inventoried in research. The smallest focused command after the existing compiler is `node --test --test-name-pattern="cancellation atomically copies|failed successor insertion" tests/invoices/persistence.test.mjs`, with explicit verified environment/config bindings already loaded. Full suites remain required later. Retain approval (:848), amended regeneration (:700), amendment/catch-up (:372/:424), initial-invoice rollback (:209), scheduler (:1060), existing constraints and retry/concurrency cases unchanged. Reuse HTTP/presentation tests as boundary regressions, built replacement smoke for route composition, and existing E2E as UI evidence only. No additional E2E or transaction mock is justified for this scope.

Manual verification here means reviewing fixture, raw-state, failure and cleanup evidence. A new browser session is N/A because neither gap needs a rendered UI oracle. No tests, builds, DB calls or browser actions were executed by this planning task.

## Performance Considerations

The proposed additional observations are bounded to one fixture's contract/history/invoices and uniquely named probe objects. No performance target or new load/race test is inferred. Keep the fault case serial; phase-wide synthetic dispatch runs require the empty owned database.

## Migration Notes

No production migration is planned. Apply existing migrations only to a new disposable target. Fixture DDL and SQL mutants are temporary, ownership-checked and removed/restored before green verification. Current main/runtime/archives and prior worker work remain protected.

## References

- [Research and coverage inventory](research.md).
- Canonical `context/foundation/test-plan.md` §2 R1/R4, §3 Phase 2, §5 and §6.2.
- S-07/S-06/S-05/S-04 source decisions and precise code/test anchors in research.

## Progress

Checked items below record authorized execution, not the earlier research-only review.

### Phase 1: Owned disposable setup and baseline reuse

#### Automated

- [x] 1.1 Owned disposable target, full migrations, explicit environment/config binding and API/DB actor identity verified; root runtime preserved. — cee5098
- [x] 1.2 Existing selected persistence baselines and observer/witness feasibility controls pass with asserted cleanup. — cee5098

#### Manual

- [x] 1.3 Review fixture matrix and target ownership evidence before test changes. — cee5098

### Phase 2: Strengthen the two existing persistence cases

#### Automated

- [x] 2.1 Strengthened approved-snapshot-after-amendment case passes its independent business and related-state assertions. — 3615f65
- [x] 2.2 Strengthened insertion-failure case proves post-update witness, exact business-state rollback, no successor and clean teardown. — 3615f65

#### Manual

- [x] 2.3 Review assertion paths and failure provenance; no prevalidation or teardown-masked proof accepted. — 3615f65

### Phase 3: Sensitivity, regression gates and bounded closure proposal

#### Automated

- [x] 3.1 Both valid SQL mutants fail intended assertions; exact definitions/source hashes restore and focused cases return green. — cca9c33
- [x] 3.2 Full persistence/regression, built replacement smoke and static/build gates pass; clean target supports a second focused run. — cca9c33
- [x] 3.3 Cookbook and scoped Phase 2 ledger proposal reconcile actual evidence without changing Phase 3/4 or earlier records. — cca9c33

#### Manual

- [x] 3.4 Review bounded closure and remaining limits; all owned fixtures/probes/services are cleaned. — cca9c33
