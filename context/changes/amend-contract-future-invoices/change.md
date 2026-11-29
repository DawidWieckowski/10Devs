---
change_id: amend-contract-future-invoices
title: Amend a contract for future invoices
status: implemented
created: 2026-11-29
updated: 2026-11-29
archived_at: null
---

## Notes

Roadmap S-04. Billing policy approved on 2026-11-29. Base: S-03 merge b5340d4.

## Verification

- Phase 1 (`274dfbc`): Applied the migration to a disposable database containing a contract and invoice. The invoice row matched before and after. Revision zero retained the original terms.
- On 2026-11-29 in Warsaw, inspected catch-up rows with the original `12.34 PLN` through that date, including a missing invoice due that day. Later rows used `45.67 PLN`. Replacing the dispatch amount deliberately caused the amendment regression to fail, and restoring it returned the suite to green.
- Phase 2 (`0ad547b`): In the Orchestrator Browser panel, a second employee edited a saved contract. The detail page showed `45.67 PLN`, with the first and recurring invoices still at `12.34 PLN`. Verified retained invalid input, stale-edit rejection and reload recovery, and anonymous access returned HTTP 401. No browser errors were captured. The HTTP regression failed when the save redirect was deliberately changed and passed after restoration.
- Final gates passed: 33 contract tests, 23 invoice tests, Astro check, lint, and build. Astro reported two existing deprecation hints and lint reported two existing scheduler warnings.
