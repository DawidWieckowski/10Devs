<!-- PLAN-REVIEW-REPORT -->

# Plan review: invoice deletion

Date: 2026-12-23. Baseline `69ab29b`. Verdict: SOUND for the confirmed local scope. Review mode: two serial author lenses, not independent/native/provider approval.

Completeness/drift lens: the four phases cover the confirmed invoice policy, auth/revision/repetition, independent financial history, period reservation/future scheduling and visible delete/restore semantics. Contract retirement and paused Phase3 are excluded. Thirteen unchecked criteria map one-to-one between phase criteria and Progress. Existing tests are reused where their oracle applies; the new UI state needs a focused browser scenario.

Safety/pattern lens: retained Deleted rows preserve scheduler existence and unique-period reservation. Existing status guards reject deleted mutations, while database eligibility must independently protect all chain/approved/cancelled records. Transactional lifecycle events preserve transition attribution without changing business snapshots. Disposable administrator cleanup may cascade only those event rows with their fixture invoice, not purge financial history through the new application operation. Setup, valid sensitivity, exact restoration, privacy and owned cleanup are explicit gates.

Planning corrections incorporated: preserve first-period identity rather than filtering the deleted root into a misleading Missing state; make repeated commands no-op transitions; require actual source-linked final evidence and literal viewport limits. No unresolved material planning finding. Execution feasibility and all thirteen criteria remain unproven; this review is not implementation approval.
