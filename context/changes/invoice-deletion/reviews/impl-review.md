<!-- IMPL-REVIEW-REPORT -->

# Invoice deletion implementation review

Date: 2026-12-23. Baseline: `69ab29b`. Reviewed phases: 1, 2, 3, 4. Review mode: two serial author lenses (completeness/drift, then safety/patterns), as authorized. This is not independent, native or provider approval; no PR was created.

## Verdict

No unresolved material implementation finding. Plan adherence, scope discipline, safety/quality, architecture, pattern consistency and all thirteen execution criteria pass for the approved local policy. Three verified functional commits and exact preservation/zero-residue checks are complete; the evidence and SHA-writeback commits finish the clean-tree closeout. This verdict does not approve main integration, publication, production migration or deployment.

## Completeness and drift lens

The new migration retains the invoice and its period indexes, changes only status/revision through a row-locked authenticated RPC and writes one lifecycle audit event in the same transaction. Approved/cancelled invoices and all chain participants are rejected before writes. Repeat target-state requests do not change revision, attribution or event cardinality. Stale transitions cannot replay deletion after restoration. Existing edit/regenerate/approve/replacement state guards remain unchanged.

The real repository, strict HTTP boundary, private response mapping, retained Deleted read model and deliberate review/restore UI match phases 1–3. Existing first-period/history navigation remains intact. Persistence tests assert retained full state, authored schedule periods, audit actors/time windows and legal outcomes under competing requests. The browser test verifies actual rendered behavior instead of duplicating database transaction claims.

Two additional test infrastructure files (`tests/e2e/global-setup.ts`, `auth.setup.ts`) allocate an isolated deletion account. This is a necessary fixture correction demonstrated by the first full-run failure, not a framework expansion. The small deletion diagnostics module follows the existing bounded operational-log pattern while preserving privacy; no Sentry filter or external monitoring configuration changed. No shipping scheduler, existing migration, replacement/privacy assertion, CI, guide, archive or paused Phase 3 file changed.

## Safety and pattern lens

- `supabase/migrations/20261223000100_invoice_deletion.sql`: empty search path, authenticated execute grant only, row lock, immutable financial fields, protected-chain predicate, transactional event insertion, RLS/no ordinary direct lifecycle writes. The existing active/root uniqueness and dispatcher existence predicate retain period reservation. Audit cascading removes only audit rows when an administrator deletes its fixture invoice; the application operation never physically deletes invoices or related history.
- `src/lib/invoices/repository.ts:setInvoiceDeleted` and `http.ts:submitInvoiceDeletion`: only known results and exact action/revision commands; anonymous/foreign-origin/forged requests fail before persistence. Errors retain safe private statuses, bounded diagnostics and no provider fields. Expected domain rejections are not error-log noise.
- Invoice detail and deletion review: saved snapshot only, no browser-supplied financial values; failed successor lookup hides transitions, direct RPC remains authoritative, and eligibility is rechecked on confirmation. Deleted detail is read-only and restores the same identity; future billing is explicitly unchanged.
- Feature tests and existing fixtures: independently observed full records and database-clock bounds; no sleeps as ordering proof, no overlap claim from Promise.all, isolated auth sessions, asserted cleanup, zero retries/skips. Sensitivity proves a valid business regression, not a setup failure, and restores exact source/test/function metadata before fresh green.

## Findings and resolutions

| Finding                                                      | Evidence and correction                                                                                                                                                                                                             | Result                                                                                 |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| F1: shared auth invalidated parallel deletion UI             | Initial `deletion-ui.spec.ts` failed waiting for Restore; saved page was Sign in required after copy-draft sign-out. Added fourth dedicated account/session in existing setup, preserving the assertion and auth behavior.          | Full built suite 4/4 twice after correction.                                           |
| F2: newly mapped storage failures lacked bounded diagnostics | Repository and callback catches originally returned unavailable silently. Added `deletion-diagnostics.ts`, known categories only; malformed/provider-result tests assert canary/identifier absence. Existing R6 remained unchanged. | Focused assertions and full invoice suite pass.                                        |
| F3: new test/UI lint findings                                | Removed one redundant UI condition; used genuine Promise-returning test callbacks and explicit unknown/body typing. No runtime validation or negative assertion was weakened.                                                       | Full lint: 0 errors, 6 inherited warnings.                                             |
| F4: first sensitivity receipt lacked test-byte linkage       | Added current persistence-test hash and exact-byte guard to the task-owned sensitivity receipt, then repeated the same valid feature-only check.                                                                                    | Intended business red, exact restore and fresh green 1/1; final invoice suite 114/114. |

## Criteria and limits

Evidence by phase and gate is in [execution.md](../execution.md); the canonical criterion state is [plan.md](../plan.md). All functional execution evidence is complete. Owned business/audit/auth counts were 0/0/0/0/0 before stack removal, followed by no owned containers, network, bindings, auth fixture state or preview/backend listeners.

The supported live panel was inspected at 1920×1080; mobile is unverified. Node 24 differs from CI 22. Inherited dependency advisories, existing lint warnings and Astro deprecation hints remain; no dependency remediation was performed. Production Sentry delivery remains unverified, and new deletion logs have no external-delivery proof. These are explicit limits, not claims of new production defects. Phase 3 remains paused independently at 5/12.
