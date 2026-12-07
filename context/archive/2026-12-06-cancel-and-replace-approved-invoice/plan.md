# Cancel and replace approved invoices implementation plan

## Overview

Implement S-07 / FR-008: an employee deliberately cancels an approved invoice and creates one linked unapproved replacement for the same contract and due date. The cancelled invoice remains readable with its saved snapshot and original approval metadata.

## Current State Analysis

Base 0717b2d contains completed S-06 approval behavior. Invoice edits and regeneration already require unapproved status and revision checks. The current unique contract/due-date constraint prevents any replacement. Dispatch functions name that constraint's columns in ON CONFLICT. Contract pagination uses due date alone. No S-07 change existed before this work. Main checkout has a newer archival-only S-06 commit and remains untouched.

## Desired End State

Employees can review and confirm cancellation with replacement. Confirmation atomically cancels the reviewed approved record and copies its business snapshot to a fresh unapproved invoice. Both records retain the original contract and due date and have navigable predecessor/successor links. Concurrent requests and retries create one successor. Scheduling never creates an unrelated duplicate; later periods still generate normally.

## Scope

Copy the approved saved snapshot, as explicitly chosen by the human, rather than current contract terms. Existing unapproved edit/regenerate/approve behavior applies to the replacement. No payments, PDF output, cancellation-only workflow, contract rescheduling, account changes, hosted migrations, publishing or archive changes.

## Implementation Approach

Use the existing authenticated security-definer RPC and form-boundary conventions. Replace whole-period uniqueness with one root per period and one active record per period, plus one successor per predecessor. A same-period composite foreign key preserves linkage. Keep contract lists rooted at the original invoice so due-date pagination remains stable; follow replacement links to inspect descendants. Read-only history is shared by employees.

## Critical Implementation Details

Cancellation acquires only the invoice row lock, matching approval. Repeated cancellation returns the existing successor without changing attribution. Cancelled invoices must be rejected by approval as well as correction/regeneration. The shared contract_history.dispatch function behind both public dispatch wrappers needs conflict handling compatible with partial unique indexes; their NOT EXISTS checks continue to include cancelled records.

## Phase 1: Atomic persistence and repository

### Changes Required

- **File:** `supabase/migrations/20261206000100_invoice_replacement.sql`. **Intent:** add cancelled state, cancellation actor/time, predecessor link and replacement RPC. **Contract:** approved-only, revision-bound, authenticated atomic transition; copied business fields; consistent metadata; one root, active record and successor; reject reapproval; compatible dispatch conflict handling.
- **File:** `src/types/database.ts`, `src/lib/invoices/repository.ts`. **Intent:** expose replacement metadata and typed RPC outcomes, successor reads and root-only period lists. **Contract:** exact text amounts, safe invalid/unavailable results, same-period pagination.
- **File:** `tests/invoices/persistence.test.mjs`. **Intent:** prove snapshot, permissions, rollback, concurrency, constraints, replacement chains and scheduling behavior using an empty disposable stack.

### Success Criteria

#### Automated Verification:

- Invoice suite passes on a session-labelled empty disposable stack: `npm run test:invoices`.
- Contract suite passes on the same disposable stack: `npm run test:contracts`.

## Phase 2: Employee confirmation and history

### Changes Required

- **File:** `src/lib/invoices/http.ts`, `src/env.d.ts`, `src/pages/api/invoices/[id]/replace.ts`. **Intent:** enforce authenticated same-origin deliberate confirmation with only the reviewed revision. **Contract:** private no-store, 303 successor redirect, 400/403/404/409/422/503 failures without provider leakage.
- **File:** `src/pages/invoices/[id]/replace.astro`, `src/pages/invoices/[id].astro`, `src/lib/invoices/presentation.ts`. **Intent:** show exact saved review, explicit cancellation warning, non-mutating Back action, cancelled history and predecessor/successor links. **Contract:** semantic tokens, keyboard-accessible native form, repeat-submit guard and fresh back-cache review; unapproved replacement retains existing actions.
- **File:** `src/components/Topbar.astro`. **Intent:** keep long employee emails and all navigation controls visible at the mobile viewport. **Contract:** stack rows on mobile, wrap long email text, retain desktop row layout and existing navigation behavior.
- **File:** src/layouts/Layout.astro. **Intent:** preserve the signout draft listener on confirmation forms with a field named action. **Contract:** resolve the action attribute against the page URL; named form controls must not shadow the target URL.
- **File:** `tests/invoices/http.test.ts`, `tests/invoices/presentation.test.ts`. **Intent:** cover strict form validation, failures, redirect and cancelled presentation.

### Success Criteria

#### Automated Verification:

- Invoice regression suite passes: `npm run test:invoices`.
- Build passes: `npm run build`.
- Astro diagnostics pass: `npx astro check`.
- Lint passes: `npm run lint`.

## Phase 3: End-to-end verification and review

### Changes Required

- **File:** `scripts/smoke-invoice-replacements.mjs`, `package.json`. **Intent:** exercise the built application against a verified disposable local stack, with two employees, real requests and retained-history assertions. **Contract:** refuse hosted/retained targets before writes; deterministic fixture cleanup; cover forged requests, retries, concurrent confirms and existing replacement correction flow.
- **File:** change plan and review records. **Intent:** record requirement-to-evidence results and review scope. **Contract:** report actual gates and limitations, never mark unobserved evidence complete.

### Success Criteria

#### Automated Verification:

- Built replacement workflow smoke passes: `npm run smoke:invoice-replacements`.
- Regression suites and final build, Astro check and lint pass.
- Browser verification covers confirm/Back, original history, successor links, editable replacement and desktop/mobile keyboard access.
- Full implementation review covers phases 1, 2 and 3 and all actionable findings are resolved.

### Final verification — 2026-12-07

The human set a genuine Responsive 390 × 844 viewport through the session DevTools. The original mobile tab was retained throughout verification. Supported captures are 509 × 1101 physical capture pixels with matching scaled aspect ratio; no CSS-width substitute or private browser interface was used.

The first mobile capture exposed Sign out clipped beside the long employee email. The minimal Topbar fix stacks rows at mobile widths, wraps the email and retains the desktop arrangement. After-fix mobile screenshots show all navigation controls visible. Long invoice and employee identifiers, review warnings and confirmation controls fit the viewport. The successor screenshot was byte-identical after an attempted horizontal scroll, proving no horizontal page movement in that checked state. A separate 1920 × 1080 desktop tab confirmed the retained row layout and working history-link click without resetting the mobile tab.

Mobile verification passed real sign-in, saved approved review, Back with an exact unchanged-row comparison, keyboard Tab/Shift+Tab focus and Space confirmation, exact copied unapproved successor for the same contract/date, original cancelled/read-only attribution, both history links, actual edit to 12.35 PLN and regeneration to 12.34 PLN. Final database checks retained original business/approval fields and one active successor. Revisiting the cancelled review offered no new confirmation. The rebuilt seven-check smoke also proved concurrent/repeated confirmations return the same successor.

Pointer activation intermittently failed in the emulated viewport with transport timeout os10060; this was not treated as an application failure. Supported keyboard Space/Return and page-specific selector waits completed the flow after browser focus was restored through the desktop tab. No denied native control was retried or bypassed. The error log contains only the old pre-fix origin error, with no error from the rebuilt origin 65091.

Affected gates after the Topbar change passed: build, lint (zero errors, six existing warnings), Astro check (zero errors/warnings, five hints), dashboard contract check, rebuilt workflow smoke (7/7) and desktop/mobile UI checks. Existing full regression results remain 73/73 invoice tests and 33/33 contract tests; these were not repeated for the layout-only correction. Both previously recorded deliberate-break checks remain valid.

The full serial implementation review covers phases 1–3 and concludes APPROVED with no unresolved findings. This is self-review, not independent/native/provider approval. No publication, hosted migration, archive or roadmap advancement is included.

## Testing Strategy

Persistence tests inspect exact snapshots, actor/time, stable original fields, duplicate constraints, retries, concurrent requests, stale/invalid/nonapproved cases, transaction rollback, unauthenticated/direct-write denial, replacement chains and scheduler preservation. HTTP tests prove boundaries before persistence. Built smoke and the session Browser panel verify rendered pages and real mutation paths. Deliberate-break checks prove new assertions detect broken behavior.

## Migration Notes

Additive migration preserves existing records with null cancellation/link fields. Replace uniqueness indexes transactionally and update both dispatch functions in the same migration. Application rollback must retain cancellation history and links; do not remove replacement rows or reopen cancelled invoices. Hosted rollout is outside authorization. Disposable containers carry the session label and do not share retained volumes.

## References

- Authoritative `D:/Project/10Devs/context/foundation/roadmap.md`, S-07.
- Authoritative `D:/Project/10Devs/context/foundation/prd.md`, FR-008 and Business Logic.
- Human decision relayed by Orchestrator on 2026-12-06: copy approved snapshot.
- Existing S-06 base: 0717b2d.

## Progress

### Phase 1: Atomic persistence and repository

#### Automated

- [x] 1.1 Invoice suite passes on a session-labelled empty disposable stack: `npm run test:invoices`. — 6767e05
- [x] 1.2 Contract suite passes on the same disposable stack: `npm run test:contracts`. — 6767e05

### Phase 2: Employee confirmation and history

#### Automated

- [x] 2.1 Invoice regression suite passes: `npm run test:invoices`. — 6767e05
- [x] 2.2 Build passes: `npm run build`. — 6767e05
- [x] 2.3 Astro diagnostics pass: `npx astro check`. — 6767e05
- [x] 2.4 Lint passes: `npm run lint`. — 6767e05

### Phase 3: End-to-end verification and review

#### Automated

- [x] 3.1 Built replacement workflow smoke passes: `npm run smoke:invoice-replacements`. — 6767e05
- [x] 3.2 Regression suites and final build, Astro check and lint pass. — 6767e05
- [x] 3.3 Browser verification covers confirm/Back, original history, successor links, editable replacement and desktop/mobile keyboard access. — edf9281
- [x] 3.4 Full implementation review covers phases 1, 2 and 3 and all actionable findings are resolved. — edf9281
