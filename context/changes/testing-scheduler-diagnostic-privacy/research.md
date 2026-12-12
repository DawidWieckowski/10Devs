---
date: 2026-12-12T19:12:25+00:00
researcher: Codex worker 10devs-2
git_commit: 5da5844db9ca1cc057a361f1a5f2fa133cf258ea
branch: ao/10devs-2/testing-trust-boundary-research
repository: 10Devs
topic: "One uncovered non-e2e protection for private invoice failure diagnostics"
tags: [research, invoice-scheduling, diagnostic-privacy, synthetic-canaries]
status: complete
last_updated: 2026-12-12
last_updated_by: Codex worker 10devs-2
---

# Research: Protect private invoice scheduler failure diagnostics

**Date:** 2026-12-12T19:12:25+00:00  
**Researcher:** Codex worker 10devs-2  
**Git Commit:** 5da5844db9ca1cc057a361f1a5f2fa133cf258ea  
**Branch:** ao/10devs-2/testing-trust-boundary-research  
**Repository:** 10Devs

## Research Question

Select one high-impact uncovered failure scenario from the authoritative `D:/Project/10Devs/context/foundation/test-plan.md`, preferably Phase 1 R5/R6, and ground its actual path, independent behavioral oracle and cheapest useful non-e2e test. Do not write or run tests, send test requests, change production behavior, or advance to planning during this research gate.

## Summary

Select **R6: a failed scheduled invoice run exposes private diagnostic details in application logs or the rejected error returned to the scheduled-event caller**. This belongs to the accepted sensitive-output phase (`D:/Project/10Devs/context/foundation/test-plan.md:39,50,56`). The inspected production wrapper already suppresses the underlying exception, logs a generic failure marker and rejects with a new generic error (`src/lib/invoices/scheduler.ts:66–73`). No leak or vulnerability was demonstrated.

The uncovered protection is an executable assertion on that wrapper's diagnostic outputs. The inspected scheduler unit file imports and tests the lower-level generator, billing-date and limit helpers, not the logging wrapper (`tests/invoices/scheduler.test.ts:3,24–80`). Existing built scheduled smoke dispatches successful events and checks their outcome; its own catch prints a sanitized test-run failure rather than asserting application log arguments (`scripts/smoke-invoices.mjs:86–89,160–219`). A focused Node test can exercise the real wrapper and generator while replacing the outbound fetch boundary and capturing console sinks. This needs no browser, database, actual credentials or network traffic.

## Detailed Findings

### 1. Real path, boundaries and existing coverage

**Production path:** Cloudflare's scheduled entry calls `runInvoiceSchedule(event.scheduledTime, env)`, passes the returned promise to `waitUntil`, and awaits that same promise (`src/worker.ts:13–20`). Within this inspected path, the wrapper awaits `generateDueInvoices`, emits billing date/count on success, and catches any generator failure before emitting `invoice_batch_failed` and throwing `Error("Invoice batch failed")` (`src/lib/invoices/scheduler.ts:66–73`). Observability is enabled in the Worker configuration (`wrangler.jsonc:14–16`), making application diagnostics a relevant output audience; hosted log delivery/retention was not inspected.

The generator validates time/configuration/URL, then invokes fetch against the invoice-generation RPC. Its service credential is deliberately present in request authentication headers; request data consists of scheduled time and a bounded limit (`src/lib/invoices/scheduler.ts:29–58`). That trusted outbound header is a permitted audience. It rejects non-success responses, parses successful JSON and rejects invalid inserted counts (`src/lib/invoices/scheduler.ts:59–62`). A rejected transport promise or rejected JSON parse can therefore reach the wrapper's catch. The proposed canaries model untrusted diagnostics crossing that existing boundary; they do not assert that a real provider currently returns customer data.

**Candidates inspected before selection:**

- Basic R5 employee provisioning denial/role spoofing is already asserted before privileged work in unit tests (`tests/employees/http.test.ts:16–43`; `tests/employees/authorization.test.ts:4–17`). The real-auth smoke covers anonymous/employee denials, metadata spoofing and subsequent access checks (`scripts/smoke-employees.mjs:160–187`) plus trusted-role revocation and public-signup closure (`scripts/smoke-employees.mjs:271–293`). Do not duplicate those same cases as this change; this does not certify every possible R5 case.
- HTTP/client-asset credential non-disclosure is already checked by the employee smoke's synthetic fixture-secret list, body/header inspection and recursive built-client scan (`scripts/smoke-employees.mjs:60–73,75–93,295–304`). Those checks are scoped to their inspected responses/assets; they do not capture scheduler console calls.
- The scheduler test's existing failure case asserts only that `generateDueInvoices` rejects for a non-success response and three invalid counts; it does not assert error contents or emitted diagnostics (`tests/invoices/scheduler.test.ts:72–80`). Its imports omit `runInvoiceSchedule` (`tests/invoices/scheduler.test.ts:3`). A regression that adds raw exception/environment logging in the wrapper would not be observed by those helper assertions.
- Read-only searches across `tests/`, `scripts/` and `src/worker.ts` for `runInvoiceSchedule`, `invoice_batch_failed`, console capture and runtime log inspection found no executable scheduler-log-content assertion. The conclusion is bounded to this checkout and those inspected test/smoke paths, not all historical manual runs or hosted tooling. Historical S-03 notes explicitly call for a manual sanitized-failure/recovery check (`context/changes/recurring-invoice-catch-up/plan.md:71,80`); that historical requirement is not dismissed or represented as a new automated privacy test.

### 2. Observable protection and independent oracle

The independent oracle is the accepted R6 requirement: synthetic sensitive fields must reach their permitted audience but not unintended logs/errors, including failure paths (`D:/Project/10Devs/context/foundation/test-plan.md:39,50`). It is corroborated by the earlier first-invoice contract requiring aggregate logs without personal data/secrets (`context/changes/first-automatic-contract-invoice/plan.md:95`) and recurring-invoice contract requiring a sanitized failure and a rejected scheduled event (`context/changes/recurring-invoice-catch-up/plan.md:47`). S-08's server-only credential decision remains relevant (`context/archive/2026-12-07-administrator-provisions-employees/plan.md:151`), but its response/client-asset checks do not prove scheduler-log privacy.

For this one scenario, useful protection means:

- When the outbound operation fails with a synthetic credential/customer canary in its diagnostic details, the caller still receives a rejection; operational failure must not be hidden as success. The error visible from the wrapper must exclude those canaries.
- Under the same failure, captured application diagnostic arguments exclude canaries, environment objects and raw upstream errors. A generic failure signal remains observable, with no success log. Exact current marker/message may be asserted as an existing interface, but the privacy oracle is the independent exclusion of canaries and preservation of failure visibility, not copying a production literal into an expected value.
- In a successful control case, permitted aggregate billing date/count can be logged; the service-key canary may reach the fake trusted RPC request headers, but must not appear in application diagnostic output. This distinguishes required credential use from leakage.

Transport rejection (including an Error with a cause), non-success HTTP responses with synthetic diagnostic bodies, malformed successful JSON, invalid result counts, and invalid/missing configuration are relevant edge/error shapes because they enter the inspected generator/wrapper paths (`src/lib/invoices/scheduler.ts:35–62,66–73`). The later plan should select focused representatives with distinct boundary value, rather than multiply equivalent status codes. Inspect Error message, stack and cause explicitly: serializing an Error with plain JSON can omit the very sensitive fields the test intends to observe. Do not print failing canary-bearing provider diagnostics to real logs during verification.

**Persisted no-change scope:** this proposed diagnostics test does not send an actual request or touch a database. It cannot prove database rollback or unchanged invoice rows, and must not claim to. Transaction/history tests remain separate protections. Missing/invalid configuration can additionally prove no fetch call occurs; failed requests can prove failure remains visible without inferring whether any remote transaction committed.

### 3. Cheapest useful non-e2e layer, constraints and safe setup

Use the existing TypeScript-to-Node test runner for a narrow unit/HTTP-boundary test of the real `runInvoiceSchedule` + `generateDueInvoices` path. Replace global fetch before invoking the wrapper, since its generator's default fetch is resolved when called (`src/lib/invoices/scheduler.ts:29–33,68`). Capture console methods at the output boundary; do not mock the wrapper or generator. No production injection seam is required by the inspected code.

The current test compiler already includes invoice library/test TypeScript (`tsconfig.contract-tests.json:17–18`), and the existing invoice script includes the compiled scheduler test (`package.json:24`). CI invokes that invoice script (`.github/workflows/ci.yml:56–59`), so no new framework or CI pipeline is justified merely to host this assertion. The full invoice script also runs real persistence tests, so focused later verification should use the compiled scheduler file directly when no disposable database is configured; do not invoke the persistence suite against retained data.

Safe setup must use synthetic canaries and a fake valid loopback RPC target; restore fetch/console mocks on both success and failure and avoid concurrently running cases that share global sinks. Official Node 22 documentation confirms test-context method mocks record arguments and restore when the test ends ([Node test runner](https://nodejs.org/docs/latest-v22.x/api/test.html), checked 2026-12-12 through Context7). This is documentation grounding, not a test execution result. Preserve test isolation and ensure assertion failures cannot leave logging disabled for other tests.

Expected later verification should demonstrate failure sensitivity by deliberately adding raw sensitive output or rethrowing the underlying canary-bearing exception, observing the new assertion fail, and restoring exact source before a green check. That is a required quality signal for the eventual plan, not an experiment performed in research. A later plan must include an explicit infrastructure/setup phase even when reusing the runner, and name the behavior asserted in each phase. No such plan has been written here.

## Code References

- `src/worker.ts:13–20` — scheduled-event entry and promise propagation.
- `src/lib/invoices/scheduler.ts:29–63` — trusted outbound credentials, response/error boundaries.
- `src/lib/invoices/scheduler.ts:66–73` — aggregate success output and sanitized failure output.
- `tests/invoices/scheduler.test.ts:3,24–80` — current helper coverage and absence of wrapper-output assertions in this file.
- `scripts/smoke-invoices.mjs:86–89,160–219` — successful built events and test-runner catch, not log-content assertions.
- `scripts/smoke-employees.mjs:60–93,160–187,271–304` — existing provisioning and output protections that should not be duplicated.
- `package.json:24`; `tsconfig.contract-tests.json:17–18`; `.github/workflows/ci.yml:56–59` — existing compiler, runner and CI route.

## Architecture Insights

The selected seam tests an application privacy boundary and retains real scheduler control flow. It does not test Supabase internals or introduce a per-record ownership rule: employee CRM sharing is intentional (authoritative PRD FR-001 and Access Control; S-08 plan `:151`). A fake outbound transport is sufficient for diagnostic privacy; a real transaction is necessary for rollback/history protections but is outside this one selected scenario.

## Historical Context

- **Supported:** S-02 requires aggregate logs without personal data/secrets (`context/changes/first-automatic-contract-invoice/plan.md:95`); current success logging is aggregate and current catch suppresses the underlying error (`src/lib/invoices/scheduler.ts:66–73`).
- **Supported with scope limit:** S-03 records failed-request/invalid-response helper tests and calls for manual failure/recovery verification (`context/changes/recurring-invoice-catch-up/plan.md:71,80`). The inspected current helper tests support failure rejection, not executable canary assertions on wrapper outputs (`tests/invoices/scheduler.test.ts:72–80`). No past manual confirmation is relabelled as a new automated test.
- **Supported with scope limit:** S-08 claims response/header/client-asset credential checks; the inspected smoke implements those surfaces (`scripts/smoke-employees.mjs:71–93,295–304`). It does not implement a scheduler console-output assertion in that inspected script.

## Related Research

No separate matching scheduler-diagnostic-privacy research artifact was found in the selected active-change path; this is a new, scoped change. The authoritative main guide is uncommitted and deliberately was not copied into this worker checkout. Research cites its actual main path rather than claiming it exists on branch.

## Open Questions and Limits

No unresolved product decision blocks this test-only scenario. A later plan must choose precise representative error cases and assertion capture mechanics, verify mock restoration, and keep the setup phase explicit. Exact hosted telemetry behavior and provider internals are not established here. Resource-limit thresholds remain the guide's unscored open question and are not introduced into this change.

Research was static/read-only apart from this change's documentation and normal lifecycle metadata. No product tests, test requests, mutations, browser checks, Docker operations or hosted calls were executed. Existing main toolkit/guide changes, archives and live/retained resources must remain untouched. Stop before planning so Orchestrator can inspect these findings.
