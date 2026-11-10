# Implementation review fixes

## F1 — Verify application database binding before mutation smoke

- Status: completed and verified on 2026-10-30.
- Approval: user selected Fix now, then approved the exact local-session preflight change.
- Changes: scripts/smoke-contracts.mjs, tests/contracts/smoke-binding.test.mjs, and package.json.
- Verification: failing regression before fix; 31 contract tests, 30 contract smoke checks, and lint passed after fix.
- Review: ../reviews/impl-review.md; reviewed phases 1, 2, 3.
