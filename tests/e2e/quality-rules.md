# Project E2E conventions

Read together with the installed M3L4 upstream quality rules. This scoped copy preserves project conventions without modifying main's pre-existing uncommitted toolkit files.

## Project conventions (10Devs local exercise)

This section is project-owned guidance; the separately installed upstream rules remain intact.

- Treat `context/foundation/test-plan.md` as the risk authority. Keep R1/R4 at persistence integration, R2 at concurrency integration, R3/R5 at HTTP plus persistence, and R6 at response, bundle, and log checks. Require separately approved browser scenarios before adding E2E coverage; never relabel existing proofs.
- Inspect live UI through the Orchestrator Browser panel. Run automated E2E with Playwright Test. Record observed accessible locators, state waits, and an independent business oracle before generation.
- Use only session-owned, labelled disposable local data and synthetic identities. Never reset retained data, send real email, use a hosted backend, or write production data. Assert cleanup success, including partial setup failures, and preserve authentication state required by parallel tests.
- Use build plus preview. Confirm the selected port is free; stop exploration servers before suite verification. Investigate hydration, isolation, and cleanup failures instead of hiding them with retries, skips, sleeps, or weaker assertions.
- Deliberately break protected production behavior, require a successful build and the intended risk assertion failure, restore exact source bytes and SHA256 unconditionally, then verify green. Never commit mutants.
- Require two consecutive exact `npx playwright test` runs on identical source, configuration, and fixture definitions. Record both results; blocked or unexecuted runs are not green evidence.
- Keep work local: no push, PR, deployment, hosted migration, archive edits, or Phase 4 CI enforcement. Main integration requires explicit authorization; the current review-and-integration task supplies it for this scoped suite and browser ledger only. Preserve unrelated main files, status, and index; leave the hook worker's checkout and probes untouched.
