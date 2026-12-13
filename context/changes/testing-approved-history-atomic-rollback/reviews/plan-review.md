<!-- PLAN-REVIEW-REPORT -->

# Phase 2 plan review

**Scope:** research, plan and brief on `ad4b7f8`; no implementation or execution. **Route:** two serial lenses by the same author. Native review requires an open PR, which this local-only task does not authorize. This is not independent/native/provider approval.

## Lens 1 — domain, oracle and coverage reuse

Checked S-07's human copy decision against S-05 regeneration and S-06 approval, then the actual assertions in persistence :700/:848/:1006/:1091/:1208 and the named smoke/UI boundaries. The plan preserves approved A versus current B, exact identity/attribution, existing history policy and the cheaper persistence layer. It extends two existing cases rather than adding a duplicate rollback test. Expected business values are authored before outputs; generated metadata is observed and then preserved, not used to invent business expectations.

## Lens 2 — transaction feasibility, safety and closure

Checked replacement SQL :39/:49/:51/:61–63, amendment :89–106, `invoiceSql` binding, disposable helper boundaries and full-state assertions before teardown. The target trigger can observe the earlier cancellation update on the inspected ordering. Witness semantics/permissions and SQL mutant validity remain explicit future execution gates. The R4 mutant can return invalid while leaving cancellation outside the insert's exception subtransaction, so full-state equality—not outcome alone—must detect it. Cleanup is targeted, ownership-checked and asserted; no retained reset, broad trigger or outer-rollback masking is accepted.

## Findings resolved in the proposal

| ID | Finding | Resolution |
| --- | --- | --- |
| F1 | A new rollback test would duplicate substantive existing :1208 coverage. | Extend that case and retain the separate first-invoice rollback test. |
| F2 | A captured approved row alone is not an independent copied-business oracle after amendment. | Explicit C/A/B inputs, literal A assertions and full related-state baselines. |
| F3 | A default sequence value could be mistaken for an execution witness. | Require `is_called`/known advancement, a standalone rollback control and a prevalidation-invalid negative control. |
| F4 | Comparing only after outer cleanup could hide a partial commit; unstable serialization could obscure the oracle. | Compare full raw state before teardown with fixed ordering/timezone; keep approval metadata and exact decimal text. |
| F5 | Loopback/empty data and default Supabase config do not establish ownership. | Explicit labelled fresh target, matching temp project config, API port/network checks and fixture actor binding before DDL. |

## Grounding and consistency

Grounding: seven existing paths checked—invoice persistence, invoice repository, contract repository, replacement migration, amendment migration, disposable helper and canonical guide. Six referenced symbols checked—`amend_contract`, `cancel_and_replace_invoice`, `edit_unapproved_invoice`, `regenerate_unapproved_invoice`, `invoiceSql`, `contractAndHistory`. Plan and brief agree on three phases; each phase criterion has a matching pending Progress item. Progress remains wholly unchecked. Future proposed helper work is identified as new local test code, not claimed to exist.

## Verdict

No unresolved material planning finding after these corrections. Ready as a proposal for separately authorized implementation, gated first on owned setup and witness feasibility. No assertion, SQL statement, build, service, network request or test was executed for this review. Phase 2 in the canonical guide remains pending; Phase 3 concurrency/response-loss and Phase 4 CI enforcement remain excluded. Closure is limited to the named R1/R4 obligations and documented reused regressions, not universal transactional correctness.
