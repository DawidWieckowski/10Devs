# Invoice scheduler diagnostic privacy — Plan Brief

> Full plan: [plan.md](plan.md)
> Accepted research: [research.md](research.md)

## What & Why

Protect the selected R6 scenario: private invoice failure details escaping through scheduler logs or caller-visible rejection. Current production sanitizes these outputs; the gap is executable regression protection, not a demonstrated vulnerability.

## Starting Point

The isolated branch starts at local main `5da5844`. Existing helper tests do not observe wrapper diagnostics. The real wrapper and generator can run under existing TypeScript/Node tests with fake outbound fetch. Accepted worker 10devs-2 research is preserved unchanged.

## Desired End State

Failures remain visibly rejected with safe diagnostics. Successful runs retain billing-date/count output and trusted fake RPC authentication. Deliberately unsafe logging and rethrowing each cause a meaningful test failure, followed by exact production restoration and green verification.

## Key Decisions Made

| Decision         | Choice                                                                   | Why                                                 | Source          |
| ---------------- | ------------------------------------------------------------------------ | --------------------------------------------------- | --------------- |
| Risk             | One scheduler diagnostic-privacy scenario                                | Highest-priority selected uncovered protection      | Research / User |
| Layer            | Real wrapper and generator; fake fetch and captured console              | Cheapest useful signal without infrastructure state | Research        |
| Observation      | Raw arguments, Error message/stack/cause, nested values, identity checks | Avoids serialization blind spots                    | Research / Plan |
| Isolation        | Sequential awaited cases, local mocks, finally cleanup                   | Prevents global contamination and real requests     | Plan            |
| Allowed audience | Synthetic key only in trusted fake RPC auth headers                      | Proves necessary credential use without disclosure  | Research / User |
| Quality proof    | Independent raw-log and unsafe-rethrow experiments                       | Demonstrates both assertions catch regressions      | User / Plan     |
| Canonical guide  | Read-only main source; scoped cookbook stays in change docs              | Preserves uncommitted guide and rollout state       | User            |

## Scope

**In scope:** setup, observer validation, transport Error with stack/cause, hostile non-2xx response, malformed JSON, invalid counts, invalid/missing configuration with zero requests, success control, deliberate breaks and local verification.

**Out of scope:** R5 and response/bundle duplication, database/persistence claims, browser, Docker, real network/credentials, framework or production seam additions, publishing, hosted changes and archival. The whole R5/R6 rollout Phase 1 remains incomplete.

## Architecture / Approach

Extend `tests/invoices/scheduler.test.ts`, already compiled and selected in CI. Invoke `runInvoiceSchedule` directly through real generator logic. Capture all diagnostic arguments without forwarding them; inspect errors explicitly and restore every global replacement on both exit paths. No production modification is expected beyond temporary verification mutations.

## Phases at a Glance

| Phase                                                     | What it delivers                                                                            | Key risk                                                    |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| 1. Infrastructure and safe observation setup              | Locked dependencies, existing runner baseline, sensitive-field observer and cleanup proof   | False confidence from blind capture or contaminated globals |
| 2. Failure diagnostic privacy and visible rejection       | Distinct transport, HTTP, parsing and invalid-count cases                                   | Private output or swallowed failure                         |
| 3. Configuration boundaries and aggregate success control | Zero requests on bad config; aggregate success and header-only secret delivery              | Privacy assertions that disable required behavior           |
| 4. Deliberate-break verification and local closeout       | Two red/restore/green experiments, focused regressions/types/lint/build and scoped cookbook | False-green tests or leftover production mutations          |

**Prerequisites:** orchestrator plan check before implementation; compatible Node (CI uses 22); existing locked dependencies installed locally if absent. No external service is required.

**Estimated effort:** one focused implementation session after the plan check, subject to dependency/setup availability.

## Open Risks & Assumptions

- Hosted telemetry and database state are outside this boundary; no claim about either follows from these tests.
- Dependency installation and static/build gates have not run yet; setup failures must be reported honestly.
- Console capture must inspect non-enumerable Error fields and restore after failure; Phase 1 explicitly validates both.

## Success Criteria (Summary)

- Every selected failure rejects visibly, without synthetic private diagnostics; configuration failures send no request.
- Success preserves aggregate observability and sends the key solely to fake RPC auth headers.
- Each deliberate disclosure regression turns red; restored production and focused regression/static/build checks turn green.

## References

- Accepted [research](research.md), including original worker provenance and business-contract anchors.
- External canonical `D:/Project/10Devs/context/foundation/test-plan.md`, R6 and quality gates; preserved read-only.
- [Full plan](plan.md) for precise cases, commands, restoration and scope.
