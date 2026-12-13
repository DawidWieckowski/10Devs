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

## Pending work

Strengthened cases, SQL-mutant sensitivity, full gates, scoped cookbook/ledger proposal, final review and closeout are not yet claimed complete.

## Phase 2 — Strengthened existing cases

The existing two cases pass with the real C → edited/approved A → amended current B sequence. Eleven explicit business values are authored before writes, including exact decimal strings, optional null differences and monthly/annual cycles. Raw observations retain complete contract/history/sibling records, original approval attribution, cancellation bounds, successor identity/linkage and no-orphan cardinality. Existing retry, read-only, regeneration and scheduler assertions remain in place. The rollback case separately rejects a negative revision without witness advancement, then requires positive post-cancellation witness advancement and exact full-state equality before teardown. Its UUID-specific DDL is removed in finally and absence is asserted.

The focused run passed 2/2 with no skips. Syntax, scoped ESLint and the existing TypeScript compiler passed. Author serial review checked literal-oracle independence, raw decimal preservation, same-fixture amendment, error checks, actor attribution, exact related-state boundaries and cleanup. No independent reviewer approval is claimed. Phase 1 commit: cee5098.
