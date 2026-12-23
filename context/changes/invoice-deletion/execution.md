# Invoice deletion execution record

## Scope and identity

Execution date: 2026-12-23, Europe/Warsaw (UTC+01:00), approximately 01:50–02:10. Baseline: `69ab29b432a63b879a26a7a0740ec6c151507c2b`. Branch: `orchestrator/m3l4-e2e/invoice-deletion`, isolated checkout `C:/Users/Bucoglowaty/AppData/Local/Temp/10devs-4-invoice-deletion`.

The human confirmed the financial policy and HIGH/zero-question/four-phase checkpoint before implementation. Statements in the research describing planning or implementation as pending are historical research-time statements, superseded by this record. No main integration, hosted operation, publication, deployment or archive change was performed. Paused Phase 3 was neither resumed nor reused.

## Phase evidence

### 1. Owned setup and database proof

The new checkout had no inherited `.env.e2e`. Before provisioning, Docker engine health, exact container/network name absence and free loopback gateway port were checked. The existing local-stack helper created four session-labelled containers and a labelled network. The task launcher checked every container label/running state/network identity and exact `127.0.0.1:55341` binding before each database-backed command. The persistence SQL observer additionally verified an API-created actor existed in that same database. All current baseline migrations were applied; the new migration was then applied with SQL stop-on-error. No retained database was reset.

Two local harness adaptations were needed: the fresh Auth issuer matched the gateway URL, and the fresh gateway buffers accommodated the existing large contract-dispatch response. Only newly generated owned configuration was used. External public/server Sentry DSNs were blank at build and runtime. Generated synthetic accounts were confirmed locally without email delivery.

The first persistence regression failed because `set_invoice_deleted` was absent (`PGRST202`). After implementation, three feature cases passed. They assert full retained invoice fields, unchanged contract/history, independent period/cardinality expectations, lifecycle action/revision/actor and database-clock bounds, stale/no-op behavior, rejected anonymous/direct/protected-chain writes, legal competing delete/restore/approval outcomes, retained deleted period and unchanged later billing. The requests prove legal serialized outcomes, not an observed-overlap or exactly-once-transport claim.

### 2. Repository, API and reads

Real persistence cases call the repository wrapper. Focused HTTP tests verify strict action/revision commands, authentication/origin rejection before persistence, duplicate/forged fields, safe private response mappings and all successful/no-op redirects. Malformed provider results and provider failures return unavailable while bounded diagnostics omit canaries and identifiers. Existing R6 tests were retained unchanged.

Deleted presentation retains first-period identity and every saved snapshot value, with only the Status display changed. Existing edit/regenerate/approve/replacement RPCs reject deleted records. No scheduler function, unique period index or financial snapshot field was modified. The new audit rows are transactionally written and inaccessible for ordinary direct mutation; their fixture-invoice cascade supports administrator fixture cleanup only.

### 3. UI and browser

The actual built application supports review, Back without mutation, confirmation, same-identity Deleted/read-only state after reload, contract/first-invoice navigation and deliberate restoration. A new Playwright case exercises this flow through accessible controls. Its initial full-suite failure exposed shared-account sign-out interference from the copy-draft scenario; the saved page showed Sign in required. A fourth owned account/session fixed fixture isolation, without weakening assertions or changing application authentication. Existing generic teardown removes all accounts and fixtures.

The complete suite passed 4/4: auth setup, copy draft, replacement UI and deletion UI. Retries are zero. Supported Browser-panel inspection independently exercised review/Back/delete/restore/contract navigation on a dedicated synthetic fixture, preserving the same invoice ID. The panel screenshot metadata was 1920×1080; Playwright used its configured Desktop Chrome viewport. No mobile evidence is claimed. The dedicated fixture was removed and the managed preview stopped after inspection.

### 4. Sensitivity and regression evidence

A valid temporary change to the new database function altered `customer_name` during deletion. The independent all-field oracle reached that business assertion and failed, rather than failing setup or SQL parsing. Unconditional restoration verified source/test bytes, exact DB function definition, owner, ACL, config, security and constraint/index metadata; a fresh fixture then passed 1/1. This was new feature-specific work, not a paused Phase 3 mutation. A second receipt added exact current test-byte linkage after review identified its absence in the first receipt.

Final sensitivity SHA-256 receipt:

- Migration: `63b2cc9e540ea03dfb28ba0fcbf006f959c908d7413952673a5ea144d8971929`.
- Persistence test: `968a882d43ee18aac4afc2d86b03b540102e2e7c1a07f9fec0df10cfef0de5da`.
- Restored function definition: `4794ccfe51ab817285997db70ca810a18e70a4660e4bd39f0671c34c192f8f7b`.
- Restored metadata: `d1fbdd80e42ca655e57400d3123bf0a0dc958dc2cf5ab663f7d4cc114f330e62`.

Private working receipts and guarded harness source remain under system TEMP: `invoice-deletion-sensitivity/`, `invoice-deletion-sensitivity.mjs`, `invoice-deletion-run.mjs`, and `invoice-deletion-final-invoices.log`. They contain owned synthetic test material; they are not public artifacts. Temporary browser credentials and bindings are removed during cleanup. No mutant is committed.

Final gates:

| Gate                                                      | Result                                                |
| --------------------------------------------------------- | ----------------------------------------------------- |
| Contract-test TypeScript compiler                         | Pass                                                  |
| Invoice suite, including existing privacy/scheduler tests | 114/114, zero skips                                   |
| Contract suite                                            | 35/35, zero skips                                     |
| Built replacement/scheduled-event smoke                   | 7/7                                                   |
| Full built Playwright suite                               | 4/4, zero retries/skips                               |
| Full lint and dashboard scoped check                      | Pass, 0 errors; 6 existing warnings                   |
| Astro check                                               | 0 errors, 0 warnings, 7 existing hints                |
| Production build with blank telemetry                     | Pass, also rebuilt by final E2E run                   |
| Valid feature sensitivity                                 | Intended business red; exact restore; fresh green 1/1 |

Lint correctly stopped an intermediate gate sequence on typing issues in new tests; later gates were not claimed from that stopped run. The fixes preserved the assertions. Final compiler/full invoice and subsequent lint/Astro/build/E2E/smoke receipts supersede intermediate results.

## Preservation, cleanup and limits

The fresh main comparison includes 362 tracked files, all 32 immutable archive files, clean status, raw index, staged entries/flags, ignored runtime hashes, original research/Builder documents, paused draft/checkpoint documents and four prior evidence artifacts. Before local commits, every protected aggregate matched; the original refs also matched. Only the new feature branch is intended to advance. The paused draft remains `f0b2107120568f134aca0b4f37ba5cb62e72dd77fab77863c52e388e89d18a1b` and Phase 3 remains paused at 5/12 on `14bef80`.

Node 24.22.0 differs from CI Node 22. Existing dependency advisories were not remediated or re-audited in this feature. Production Sentry delivery remains unverified; the new bounded deletion diagnostic is a local Worker log, with no external-monitoring delivery claim. No source maps, real events or hosted writes were sent. The financial policy does not expose hard purge or delete approved/cancelled/chain invoices.

Closeout passed: contracts, invoices, contract-history rows, lifecycle events and auth users were all zero before removal. Exact session-labelled containers/network were removed, generated `.env.e2e` and preview bindings were removed, E2E auth state was absent, and no listener remained on 4321 or 55341. No monitor or background test job remains; the shared Docker engine and retained containers were left alone.

After the three functional commits, every protected aggregate still matched the fresh baseline, including main's clean status/raw index/entries/flags, 362 tracked files, 32 archives, protected runtime, Builder plan, original research and paused execution documents, and four earlier evidence artifacts. Ref comparison found only this feature branch advanced; no other ref was removed or changed. The Builder plan retained SHA-256 `5c5cd335e290f923a7da2536e0de0489d06cb2116d1ff340d87489a253552be7`. The migration and persistence-test digests still match the sensitivity receipt.

Functional commits: `0ec1fc1` (persistence and proof), `979b0c5` (API/read model), `4a32e3c` (UI and isolated fixture). Phase 4's evidence commit is linked from the plan Progress rows by the closing metadata commit; that epilogue intentionally does not write its own SHA back into itself. Final Git status is checked after the epilogue. See [implementation review](reviews/impl-review.md) for the serial review and resolved findings.
