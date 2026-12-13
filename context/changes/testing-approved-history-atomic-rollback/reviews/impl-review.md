<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Approved invoice history and atomic replacement rollback

- **Plan**: [plan.md](../plan.md)
- **Scope**: Full plan, three phases
- **Reviewed phases**: 1, 2, 3
- **Date**: 2026-12-13
- **Verdict**: APPROVED within the authorized local scope
- **Findings**: 0 critical, 0 unresolved warnings, 0 unresolved observations
- **Review route**: Two serial lenses by the implementation author. No independent, native or provider approval. Native review needs an open PR; publication is forbidden. No review PR was opened.

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | PASS    |
| Scope Discipline    | PASS    |
| Safety & Quality    | PASS    |
| Architecture        | PASS    |
| Pattern Consistency | PASS    |
| Success Criteria    | PASS    |

## Lens 1 — Plan adherence and domain oracle

Phase 1 reuses the existing helper, production migrations and persistence transport, with ownership labels, port/network and API/DB actor binding before DDL. It demonstrates the sequence's false-to-true call state surviving rollback, targeted fault provenance, an unrelated-replacement control and raw observer sensitivity. Fixture cleanup is asserted. No privilege grant or production fault hook was added.

Phase 2 changes the two existing cases rather than adding duplicates. S-07's human-approved saved-snapshot copy remains distinct from S-05's current-contract regeneration. Literal A and B cover all eleven business snapshot fields before outputs; nine directly editable values, cycle and currency obey the real contract. A real authenticated amendment creates B and typed history while A remains exact. Success permits only cancellation metadata/revision on the original and a new checked successor; current contract, complete history and siblings remain exact. Original approver/time survive; a different employee cancels. Existing retry/read-only/scheduler assertions remain, and regeneration explicitly verifies B.

The rollback case compares a complete fixed-order, UTC raw snapshot before cleanup, including current contract, typed history, all own invoices and predecessor-linked rows. It requires the post-cancellation status/revision/actor/time check and positive sequence witness before full-state equality and no-orphan assertions. A prevalidation rejection cannot satisfy it. The canonical raw string avoids nested decimal conversion to JavaScript numbers.

Phase 3 supplies valid compiled/applied SQL mutations, the intended red diagnostics, unconditional exact DB-definition/metadata restoration and fresh green reruns after each. Complete regression/static/build/smoke and a later clean focused repeat passed. Cookbook/ledger text is confined to the execution proposal; the canonical guide is unchanged. Progress records all ten criteria against actual evidence, with manual items referring to author review rather than human or independent approval.

## Lens 2 — Safety, reliability and project patterns

Reviewed the complete implementation diff against the plan, existing invoice `invoiceSql`/fixture/teardown conventions and contract persistence cleanup. Added helpers are file-local and reused only by the two cases. Table interpolation uses a fixed whitelist, UUID inputs are constrained, numeric revision interpolation is validated, and DDL object names contain only a generated fixed prefix/UUID suffix. No customer-controlled input reaches these SQL fragments. All synchronous SQL observations are bounded to fixture scope; this follows the existing direct-Docker observation seam, with no production abstraction or dependency addition.

The trigger is gated to one predecessor, has an empty search path and default invoker privileges; existing RPC permissions are retained. The prerequisite error has a distinct code from handled constraint failure. DDL creation/drop is transactional; `finally` includes partial-setup cleanup, catalog assertions and preservation of original errors through `AggregateError` if cleanup also fails. The suite remains serial for the fault fixture. Business equality is asserted before teardown, so cleanup cannot hide partial commits. Unrelated-target and observer controls were proven during setup rather than claimed from code inspection.

Both mutants preserve production signature/owner/ACL/config/security-definer metadata and apply successfully before tests run. R1 fails the literal-A business assertion; R4 reaches its witness and fails full-state equality. Neither is counted from setup/compile errors. Original function bytes/hash and migration-source bytes remain exact after each and at final DB inspection. Probe/account/business residue was zero before the owned stack was removed.

Execution adaptations addressed observed setup failures only: explicit child environment loading, temporary owned Kong header capacity and documented Auth issuer configuration. No assertion weakening, retries, skips, constraint changes, relaxed guards or retained writes were used. Root runtime and unrelated main/index/archive bytes remain protected. Auth recreation retained disabled signup and unusable SMTP. The built smoke disposed its harnesses. No service is left running.

## Success-criterion evidence

| Phase | Criteria | Evidence                                                                                                                                                                                                                          |
| ----- | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1     | 1.1–1.3  | Owned setup/migrations/identity; observer and sequence controls; original selected baseline 2/2; fixture/ownership author review                                                                                                  |
| 2     | 2.1–2.3  | Strengthened selected cases 2/2; explicit literal/state/provenance checks; assertion-path author review                                                                                                                           |
| 3     | 3.1–3.4  | Two intended mutant reds and exact restores followed by individual greens; invoices 94/94, contracts 35/35, smoke 7/7, Astro/lint/build; final clean focused 2/2; bounded proposal; final zero residue and stopped owned services |

Detailed diagnostics, definition/source digests, prior setup failures and reproduction requirements are in [execution.md](../execution.md). Existing hints/style warnings are recorded there, not presented as new clean-warning claims. Source-only filtering is not claimed as a full suite: the separate full commands actually ran.

## Findings and closure limits

No unresolved material implementation finding. The three setup failures were investigated and corrected within disposable runtime scope, then affected gates reran green; they are transparently recorded rather than treated as successful attempts. Planning findings F1–F5 all have implemented evidence: reuse, independent oracle, positive witness, pre-teardown exact state and ownership.

This author review authorizes no integration/publication or canonical Phase 2 status change. Only the named R1/R4 obligations are supported. It does not certify every possible amendment/failure, Phase 3 concurrency or lost-response behavior, browser transactions, performance, hosted infrastructure or Phase 4 CI enforcement. The test suite requires the documented owned-target preflight; loopback alone is insufficient. Main and other workers remain out of scope.
