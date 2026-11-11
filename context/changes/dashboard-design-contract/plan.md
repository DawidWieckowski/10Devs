# Dashboard Design Contract Implementation Plan

## Overview

Make `/dashboard` the successful sign-in destination and build its presentation from the existing neutral semantic tokens and shared controls. Keep native navigation and signout behavior, preserve anonymous HTTP 401, and leave visual evidence and a scoped regression guard.

## Current State Analysis

The dashboard imports Layout but no shared controls. The skill scan finds 14 palette-prefix matches across 7 lines in `src/pages/dashboard.astro:9–26`; `bg-cosmic` also bypasses semantic surfaces (`src/styles/global.css:113`). Existing light/dark values and their variable-backed publication are already available (`src/styles/global.css:6,41,75`). Button and buttonVariants provide token-driven interaction styling (`src/components/ui/button.tsx:8,50`).

Middleware returns standalone HTML before the dashboard can render for anonymous requests (`src/middleware.ts:18`; `src/lib/contracts/http.ts:24`). Sign-in success currently redirects to `/` (`src/pages/api/auth/signin.ts:19`), and the auth smoke expects that destination (`scripts/smoke.mjs:59`). Dashboard content uses identity rather than contract records. Authenticated visual evidence remains unavailable because browser inspection failed.

## Desired End State

Successful password sign-in returns the existing redirect status with Location `/dashboard`. The dashboard offers a clear heading, signed-in identity, primary Open contracts link, and secondary Sign out action. Both authenticated and anonymous dashboard presentations use neutral semantic surfaces and shared action styles. Anonymous dashboard access returns 401 with a usable sign-in link and private/no-store caching; contract pages and API denial behavior retain their existing contracts.

### Key Discoveries:

- Reuse Button/variants and native semantics; Astro children passed into React asChild have not been verified (`src/components/ui/button.tsx:35`).
- Preserve Layout's user-bound draft initialization and signout listener (`src/layouts/Layout.astro:46–55`).
- Existing light/dark token definitions do not establish a theme toggle; demonstrate both through the development preview rather than adding a production toggle.
- HTTP 401 is an established contract, not a redirect bug (`tests/contracts/http.test.ts:46–62`).

## What We're NOT Doing

- Restyling contracts, authentication forms, the home page, or the entire application.
- Adding contract lists, statistics, invoices, collection fetching, or database changes.
- Adding signout pending/disabled/error behavior, client interception, or changing signout's destination `/`.
- Introducing a palette, primitive library, shadcn initialization, screenshot runner, or production theme switcher.
- Changing failed-login redirects, API denial JSON, protected-route matching, or anonymous contract-page responses.
- Deploying, running hosted migrations, creating hosted accounts, or making production writes.

## Implementation Approach

The approved approach retains existing neutral values and makes this view consume them. Preserving cosmic styling was declined; a custom motif and new action-state behavior were not selected. Reuse native anchors with exported buttonVariants and shared Button styling for submit controls, without assuming an untested Astro/React asChild boundary works.

Charges map as follows: C1 to phases 2–3; C2 to phases 1 and 3; C3 to phases 3–4; C4 to phase 3; C5 to phase 4. No charge is deferred. This planning session supersedes the research's open login-destination choice: success must now land on `/dashboard`.

## Critical Implementation Details

### Authentication boundary

For exact `/dashboard` and its normalized trailing-slash equivalent, allow the page to render an explicit anonymous branch when middleware has resolved no user. That branch sets status 401 and renders no authenticated identity or protected content. Keep the shared denial helper for other protected paths, including dashboard descendants that are not the real page. Middleware must still set private/no-store on the dashboard response. Do not weaken the guard to make screenshots easier.

### Scope of token changes

Retain the current values in global.css. Remove the dashboard's dependency on bg-cosmic without changing that shared utility, which other views may use. Shared controls may contain implementation-level dimensions; the new scan targets the cleaned view/presentation files, not token definitions or primitive internals.

## Phase 1: Environment and shared controls

### Overview

Establish a reproducible local baseline and confirm the existing Astro/React/shared-action integration without introducing dependencies.

### Changes Required:

#### 1. Baseline and integration evidence

**Files**: `context/changes/dashboard-design-contract/verification.md`, `src/components/ui/button.tsx`, `components.json`, `astro.config.mjs`.

**Intent**: Record local startup, source scan baseline, current HTTP behavior, and the native-link/shared-submit integration to use in phase 3. Inspect the configured primitive path before writing presentation code.

**Contract**: Reuse existing exports and configured renderer. Baseline is 14 regex occurrences across 7 dashboard lines; no shared primitive or dependency is added. Record blocked browser evidence explicitly rather than treating it as a pass.

### Success Criteria:

#### Automated Verification:

- Record the dashboard scan baseline and local anonymous HTTP 401 with a sign-in link in verification.md.
- Confirm existing renderer, token path, Button and buttonVariants exports, and baseline `npm.cmd run build` result in verification.md.

#### Manual Verification:

- Capture the current authenticated dashboard at 1280px and 390px widths, or record the blocker and keep this criterion pending.

**Implementation Note**: Complete automated checks and obtain confirmation of manual evidence before advancing. A browser blocker does not satisfy a screenshot criterion.

**Approved exception (2026-11-10)**: The user explicitly waived the phase 1 screenshot requirement. The supplied baseline image is retained; exact 1280px and 390px captures are not required to close phase 1. Criterion 1.3 is accepted under this waiver. Later visual-phase screenshot and state gates remain required.

## Phase 2: Token values

### Overview

Document and retain the existing neutral light/dark contract before migrating markup.

### Changes Required:

#### 1. Token provenance snapshot

**Files**: `context/changes/dashboard-design-contract/token-values.css`, `src/styles/global.css` (read-only source).

**Intent**: Deposit the chosen raw values for background, foreground, card, card-foreground, primary, primary-foreground, secondary, secondary-foreground, muted, muted-foreground, border, ring, and radius in the change folder.

**Contract**: Copy these roles from the current root/dark definitions without changing their values. Identify the source path and source revision beside the snapshot blocks. Use existing Tailwind spacing/type scales and published radius roles; add no custom dimensions. Since the runtime token block is unchanged, no runtime provenance edit is necessary.

### Success Criteria:

#### Automated Verification:

- Verify the snapshot's selected light/dark values match global.css and that global.css remains unchanged.

#### Manual Verification:

- Review the token snapshot and confirm it records the approved neutral palette and its source.

**Implementation Note**: Obtain manual confirmation before the visual migration.

## Phase 3: Dashboard and entry flow

### Overview

Apply the existing contract to the selected view and implement the approved successful-login destination.

### Changes Required:

#### 1. Shared dashboard presentation

**Files**: `src/pages/dashboard.astro`, new `src/components/dashboard/DashboardView.astro`.

**Intent**: Separate reusable presentation from request identity so production and the later state preview exercise the same markup. Present a readable, responsive surface with primary navigation and subordinate signout.

**Contract**: Use semantic role classes, standard scale utilities, and Button/variants. Retain `/contracts` href and POST `/api/auth/signout`; do not add client state. DashboardView receives explicit signed-in/anonymous presentation input; no provider client or record query belongs in it. Show long identity text without horizontal overflow. Include a main landmark, meaningful heading, and visible control names.

#### 2. Dashboard-specific anonymous presentation

**Files**: `src/middleware.ts`, `src/pages/dashboard.astro`, `tests/contracts/http.test.ts`, `scripts/smoke.mjs`.

**Intent**: Let anonymous users receive the same visual system and a sign-in affordance while preserving denial semantics.

**Contract**: Apply the authentication-boundary constraint above. Anonymous page branch has status 401, private/no-store, and `/auth/signin`; it contains no authenticated content. Existing shared helper remains responsible for other protected paths. Verify exact roots, descendants, and prefix-collision behavior remain intact. Any no-user state must choose the anonymous branch before authenticated markup is produced.

#### 3. Successful sign-in destination

**Files**: `src/pages/api/auth/signin.ts`, `scripts/smoke.mjs`.

**Intent**: Make the selected dashboard the first screen after successful password authentication.

**Contract**: Change the success redirect Location from `/` to `/dashboard`, retaining its current status. Update the successful-login smoke expectation and verify the destination with the session cookie. Failed-login handling and signout Location `/` remain unchanged.

### Success Criteria:

#### Automated Verification:

- `npm.cmd run build` and `npm.cmd run lint` pass after dashboard and routing changes.
- `npm.cmd run test:contracts:unit` passes, including protected root, descendant, and prefix-collision coverage.
- A dashboard source scan reports zero hardcoded-value matches across dashboard.astro and DashboardView.astro.
- Local anonymous HTTP checks confirm styled dashboard 401, private/no-store, sign-in link, no identity disclosure, and unchanged contract/API denial responses.
- Local authenticated `npm.cmd run smoke` passes with sign-in Location `/dashboard`, session refresh success, signout Location `/`, and post-signout dashboard 401.

#### Manual Verification:

- Review authenticated and anonymous dashboard screenshots at 1280px and 390px widths and confirm hierarchy, long-email wrapping, and usable navigation.

**Implementation Note**: Use a confirmed local fixture and verify application/provider bindings are local before authenticated checks. Keep credentials out of artifacts. Obtain manual screenshot confirmation before phase 4.

## Phase 4: States and guardrails

### Overview

Demonstrate the state contract, establish the visual gate, and prevent renewed literal styling.

### Changes Required:

#### 1. Development state preview and evidence

**Files**: new `src/pages/dev/dashboard-ui.astro`, `context/changes/dashboard-design-contract/verification.md`, `context/changes/dashboard-design-contract/screenshots/`.

**Intent**: Render DashboardView with fictional identity and anonymous entry in a development-only kitchen sink; record state outcomes and screenshots.

**Contract**: Return 404 outside development before rendering preview content. Render root and dark variants with the same tokens; no production theme toggle, auth bypass, real identity, or signout side effect is introduced. Preview controls must not submit real requests. Capture production-route behavior separately using the local session. Capture desktop/mobile evidence after visual phases and re-run the view scan. The screenshot gate requires visual review, not an automatic baseline update.

The seven-state matrix is fixed for the approved native-action scope:

| State         | Gate                                                                                                                             |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| default       | Show signed-in and anonymous views in both token themes.                                                                         |
| hover         | Demonstrate token-driven hover on the primary link, signout, and anonymous sign-in action.                                       |
| focus-visible | Keyboard-tab through applicable controls; show the ring, accessible names, and logical order.                                    |
| disabled      | N/A: these native actions have no application disabled state.                                                                    |
| error         | N/A for in-place dashboard action errors: native signout has no retained error branch; anonymous 401 is demonstrated separately. |
| empty         | N/A: this view displays identity/navigation and loads no record collection.                                                      |
| loading       | N/A: no client fetch or application pending state; browser navigation remains native.                                            |

#### 2. Persistent rule and check

**Files**: `AGENTS.md`, new `scripts/check-dashboard-ui.mjs`, `package.json`, `.husky/pre-commit` (only if necessary for hook integration).

**Intent**: Make the dashboard contract discoverable and enforce the hardcoded-value boundary through existing tooling.

**Contract**: Add a concise UI block outside the CLI-managed section naming global.css, components/ui, the preview route, and existing shadcn component-add path. Preserve unrelated instructions. Check shared components before adding primitives; use semantic tokens and standard scales in views. The dependency-free scanner follows the skill regex, targets dashboard.astro and components/dashboard presentation plus the preview, excludes token/primitive sources, and fails on matches. Add `check:dashboard-ui`, run it from the existing lint command and pre-commit hook without duplicating or replacing lint-staged behavior. Prove rejection using temporary input rather than persisting a violation.

### Success Criteria:

#### Automated Verification:

- `npm.cmd run check:dashboard-ui` passes for scoped files and rejects a temporary literal-colour fixture.
- `npm.cmd run lint`, `npm.cmd run build`, and `npm.cmd run test:contracts:unit` pass with the guard integrated.
- Production preview returns 404 for `/dev/dashboard-ui`; development preview uses fictional data and cannot submit real signout requests.

#### Manual Verification:

- Review desktop 1280px and mobile 390px screenshots of the kitchen sink in light and dark tokens, including default, hover, focus-visible, and the four justified N/A states.
- Verify keyboard order, visible focus, accessible names, and readable text/control/focus contrast in both token themes, documenting measurements in verification.md.
- Confirm production dashboard navigation and signout still work with native behavior and submit the change for `/10x-impl-review` with screenshot evidence.

**Implementation Note**: Leave manual criteria pending until confirmed. Do not mark the visual gate passed while browser access or screenshots remain blocked.

## Testing Strategy

### Unit Tests:

Retain existing protection tests and add only meaningful regression assertions for any changed boundary predicate. Check the scoped scanner with a temporary violating input. Avoid tests that mirror static class strings.

### Integration Tests:

Use local build/preview for 401 HTML, cache policy, unchanged API JSON, exact protected paths, and production preview 404. Use existing auth smoke with confirmed local credentials to exercise the successful redirect and session lifecycle. No database mutation smoke or hosted writes are required.

### Manual Testing Steps:

1. Verify local app/provider bindings, then sign in with the local fixture and confirm `/dashboard` arrival and identity.
2. Open contracts, return, refresh, and sign out; revisit the dashboard directly and inspect the styled 401 and sign-in link.
3. Inspect long identity content, keyboard controls, and responsive layout at 1280px and 390px.
4. Exercise preview light/dark default, hover, and focus states; record the N/A reasons and contrast evidence.
5. Review screenshot deltas after visual work and retain evidence in the change folder. A blocked screenshot leaves its Progress criterion pending.

## Performance Considerations

Keep rendering server-side and actions native. Introduce no client hydration, contract queries, or new dependencies for this change. The development preview is excluded from production access.

## Migration Notes

No schema or data migration. Roll back dashboard markup, middleware exception, successful-login redirect, smoke expectation, and guard as a coherent change if necessary; do not revert unrelated workspace files. Signout and existing provider configuration remain intact.

## References

- Research: `context/changes/dashboard-design-contract/research.md`.
- Approved planning decisions: neutral tokens, successful sign-in to `/dashboard`, native actions, and four phases (2026-11-10).
- UI skill: `.agents/skills/10x-ui/SKILL.md` and `references/ui-quality-checklist.md`.
- Source: `src/styles/global.css`, `src/components/ui/button.tsx`, `src/middleware.ts`, `src/lib/contracts/http.ts`, `scripts/smoke.mjs`.

## Progress

> Convention: pending rows become checked only with verified evidence. Append the closing commit SHA when committed.

### Phase 1: Environment and shared controls

#### Automated

- [x] 1.1 Record the dashboard scan baseline and local anonymous HTTP 401 with a sign-in link in verification.md. — 1820296
- [x] 1.2 Confirm existing renderer, token path, Button and buttonVariants exports, and baseline `npm.cmd run build` result in verification.md. — 1820296

#### Manual

- [x] 1.3 Capture the current authenticated dashboard at 1280px and 390px widths, or record the blocker and keep this criterion pending. — 1820296

### Phase 2: Token values

#### Automated

- [x] 2.1 Verify the snapshot's selected light/dark values match global.css and that global.css remains unchanged. — 1ec49b4

#### Manual

- [x] 2.2 Review the token snapshot and confirm it records the approved neutral palette and its source. — 1ec49b4

### Phase 3: Dashboard and entry flow

#### Automated

- [x] 3.1 `npm.cmd run build` and `npm.cmd run lint` pass after dashboard and routing changes. — 3f9e2a6
- [x] 3.2 `npm.cmd run test:contracts:unit` passes, including protected root, descendant, and prefix-collision coverage. — 3f9e2a6
- [x] 3.3 A dashboard source scan reports zero hardcoded-value matches across dashboard.astro and DashboardView.astro. — 3f9e2a6
- [x] 3.4 Local anonymous HTTP checks confirm styled dashboard 401, private/no-store, sign-in link, no identity disclosure, and unchanged contract/API denial responses. — 3f9e2a6
- [x] 3.5 Local authenticated `npm.cmd run smoke` passes with sign-in Location `/dashboard`, session refresh success, signout Location `/`, and post-signout dashboard 401. — 3f9e2a6

#### Manual

- [x] 3.6 Review authenticated and anonymous dashboard screenshots at 1280px and 390px widths and confirm hierarchy, long-email wrapping, and usable navigation. — 3f9e2a6

### Phase 4: States and guardrails

#### Automated

- [x] 4.1 `npm.cmd run check:dashboard-ui` passes for scoped files and rejects a temporary literal-colour fixture. — d89de8e
- [x] 4.2 `npm.cmd run lint`, `npm.cmd run build`, and `npm.cmd run test:contracts:unit` pass with the guard integrated. — d89de8e
- [x] 4.3 Production preview returns 404 for `/dev/dashboard-ui`; development preview uses fictional data and cannot submit real signout requests. — d89de8e

#### Manual

- [x] 4.4 Review desktop 1280px and mobile 390px screenshots of the kitchen sink in light and dark tokens, including default, hover, focus-visible, and the four justified N/A states. — d89de8e
- [x] 4.5 Verify keyboard order, visible focus, accessible names, and readable text/control/focus contrast in both token themes, documenting measurements in verification.md. — d89de8e
- [x] 4.6 Confirm production dashboard navigation and signout still work with native behavior and submit the change for `/10x-impl-review` with screenshot evidence. — d89de8e
