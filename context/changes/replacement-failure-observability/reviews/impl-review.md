<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Replacement failure observability

- **Plan**: [plan.md](../plan.md)
- **Scope**: Full plan
- **Reviewed phases**: 1, 2, 3
- **Date**: 2026-12-14
- **Code reviewed**: `842c1c6`, based on actual local main `2bb23d5`
- **Verdict**: APPROVED within authorized local scope
- **Findings**: 0 critical, 0 unresolved warnings, 0 unresolved observations
- **Route**: Two serial lenses by the implementation author. No independent/native/provider implementation approval. The separate read-only plumbing audit supplied baseline evidence; no PR/publication was used for review.

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | PASS    |
| Scope Discipline    | PASS    |
| Safety & Quality    | PASS    |
| Architecture        | PASS    |
| Pattern Consistency | PASS    |
| Success Criteria    | PASS    |

## Lens 1 — Plan, domain and regression evidence

Reviewed all three phases and the complete diff from `2bb23d5`: baseline/new verification audits, change documents, one test-script registration, the new composition regression, reporter and narrow repository/HTTP changes. No unrelated production, middleware, migration, privacy-test, ledger, CI, dependency or hook change exists. P1 is diagnostic identity loss while failure was already visible503; P2 remains static and unfixed.

Phase 1 compiled the new regression against unchanged production source and proved the exact missing-event assertion red. The event/status/privacy oracle is explicitly authored, not copied from output. Phase 2's reporter has a fixed operation/event, literal-only stage/category inputs and bounded numeric status; it never receives Error or provider data. Decoding at an unknown boundary retains real null/shape validation despite optimistic SDK types. Expected domain values, HTTP auth denial, validation and success remain quiet. Each failure has one owner: repository failures log there; an exceptional callback logs at HTTP. There is no second unavailable log after a repository event. Existing public result shapes and error message/status handling are unchanged.

The identical six-request built catalog verifies actual HTTP statuses, rendered generic body/private headers and exact Worker error-level JSON events. The observed Workers500 versus direct SDK0 transport boundary is disclosed rather than falsely inferring a cause. The production-copy reporting-loss mutant built validly, failed the intended actual Worker assertion, restored exact bytes/hash in finally and returned fresh built green. Original R6 HTTP/scheduler tests are byte-identical and pass; no privacy assertion was weakened.

Phase 3's 108 invoice, 35 contract, 7 smoke and final53 focused nodes/checks passed with compiler/Astro/lint/build. New regression registration in the existing package script prevents an orphaned test. It adds no dependency/lockfile change. Manual rows are author reviews with observable evidence, not claimed human/independent approvals. All eight criteria have bounded supporting evidence.

## Lens 2 — Safety, reliability and project patterns

Compared the real-SDK composition and mock restoration with existing invoice HTTP tests and the built harness lifecycle with the sign-in test. All fake endpoints are local and synthetic; unexpected/default network is forbidden in composition. Runtime proof uses explicit fake Worker secrets and real API paths in an isolated source archive; no authorization code bypass was added. API503 remains visible, including the route's existing rewrite/status/private-header behavior. Events omit raw messages, causes, stack traces, SQL, URLs, IDs, customers, keys, headers and cookies by construction; exact event-field and hostile-canary assertions cover all observed output audiences.

The reporter is a small file-local-domain module used only by server invoice repository/HTTP paths, not a generalized logging framework. It performs one synchronous fixed JSON console.error call, with no external transport or floating promise. Validation/history/transaction production SQL is unchanged. The typed/runtime payload seam and malformed-successor checks avoid accidental false success. Backend, direct transport, malformed data, repository exception and callback exception have useful bounded classifications; production log delivery is explicitly unknown.

Probe HTTP servers and Wrangler harnesses close in finally. The full suites reuse ownership-checked containers/network/port, explicit project config, API/DB actor binding and synthetic users. A temporary gateway routing/setup detour was investigated before writes and documented; no application assertion changed. Final DB business/user/DDL-probe counts were zero; the owned stack/volume/network was removed, and worker runtime bytes were restored. Main's 342 files, 32 archives, raw index and all310 index entries/flags, original status/runtime, other refs and prior E2E/Phase2 evidence matched the fresh resume snapshot. No other-worker hook/session was edited.

## Resolved review adaptations and limits

- SDK-type lint optimism was corrected with an unknown runtime decoder, retaining null/negative validation. The unused test directive was removed; scope and assertions stayed intact.
- The normal invoice script explicitly registers the new regression, a necessary small plan adaptation rather than a new test framework.
- The observed local Worker network conversion is reported as rpc_error/upstream500, while the direct SDK rejection proves transport_error/upstream0. No claim of exact hidden root cause is made.

No unresolved material finding. Console collection, production retention/alerts, vendor issues, release tags and deployed responder delivery remain unverified. P2 and other flows remain outside scope. The retained harness/results are listed in [execution.md](../execution.md); no deletion, deployment, main integration or publication is authorized by this verdict.
