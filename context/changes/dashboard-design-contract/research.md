---
date: 2026-11-10T21:00:33+01:00
researcher: Codex
git_commit: 158572f8f1dba0a50c69b138a5eb620ad27aa4d5
branch: main
repository: 10Devs
topic: "Dashboard design-system contract"
tags: [research, codebase, dashboard, ui]
status: partial
last_updated: 2026-11-10
last_updated_by: Codex
---

# Research: Dashboard design-system contract

## Research Question

Validate the UI pre-audit for `/dashboard`: trace token consumption and literals, shared components, authentication entry paths, and state coverage. Identify source-backed charges for one-view planning without implementing changes.

## Summary

The inspected dashboard bypasses an existing semantic token system. Extend the current Tailwind v4/shadcn contract rather than initialize another system. Its local class attributes have 14 hardcoded-value regex matches across 7 lines, no semantic colour-token references, and no shared-component imports (`src/pages/dashboard.astro:2`, `:9`, `:10`, `:13`, `:14`, `:16`, `:19`, `:26`). The token file is not globally dead: Layout imports it, and body base styles consume background/foreground (`src/layouts/Layout.astro:2`; `src/styles/global.css:121`).

Anonymous dashboard entry deliberately returns HTTP 401 with a sign-in link; presentation can improve while preserving status and cache semantics (`src/middleware.ts:18`; `src/lib/contracts/http.ts:18`). Successful sign-in currently redirects to `/`, not `/dashboard` (`src/pages/api/auth/signin.ts:19`). The dashboard remains the user-selected view; changing the login destination is a separate scope decision.

Source investigation is complete for this bounded scope. Research remains partial because authenticated rendering, keyboard focus, mobile layout, theme contrast, and screenshots could not be verified: the browser tool failed with a Windows sandbox helper setup error.

## Detailed Findings

### Existing contract and two-way audit

Values live in `:root` and `.dark`, with variable-backed publication through `@theme inline` (`src/styles/global.css:6`, `:41`, `:75`). No raw-colour publication defect was found in that inspected mapping. The `bg-cosmic` utility instead embeds a fixed gradient (`src/styles/global.css:113`), and the dashboard applies it at line 8.

The dashboard imports Layout at line 2. In its own class attributes, the skill scan matched palette prefixes 14 times on lines 9, 10, 13, 14, 16, 19, and 26; this counts regex occurrences, not complete classes or defects. Token-source literals were excluded. No colour-function literals or numeric px/rem arbitrary values matched in this file. The wrapper should map to background; panel colours to card/card-foreground/border; supporting text to muted-foreground; actions to existing primary or outline/secondary roles (`src/pages/dashboard.astro:8`; `src/components/ui/button.tsx:12`, `:16`).

The inspected UI directory contains Button and LibBadge, not an existing Card primitive. Do not claim this panel duplicates an existing Card. Button exports both its React component and `buttonVariants` (`src/components/ui/button.tsx:35`, `:50`). The latter offers a path for styling the native anchor while retaining href semantics. React rendering is configured (`astro.config.mjs:12`); shadcn targets this CSS and UI directory (`components.json:8`, `:14`). Rendering a React `asChild` wrapper around an Astro child was not tested and must not be assumed compatible.

### Entry, navigation, and state contracts

Middleware resolves the authenticated user before the protected-route check (`src/middleware.ts:5`). Exact roots and descendants are protected (`src/lib/contracts/http.ts:14`). The page denial is HTML and the API denial is JSON, both with status 401 (`src/lib/contracts/http.ts:18`). A local unauthenticated GET to `/dashboard` during this research returned 401, a private/no-store cache header, and the expected sign-in document. No credentials or application writes were used.

The dashboard displays the middleware user's email and static content; it does not load a contract collection (`src/pages/dashboard.astro:4`, `:13`). Opening contracts navigates to `/contracts`; signout is a native POST (`:17`, `:23`). The signout endpoint awaits the provider and redirects to `/` without a dashboard error branch (`src/pages/api/auth/signout.ts:4`). Layout's draft-user activation and signout listener must survive refactoring (`src/layouts/Layout.astro:46`, `:50`).

### Rules and verification infrastructure

The inspected AGENTS.md contains the toolkit UI-chain guidance, but no project-specific token/component/visual-gate rule (`AGENTS.md:1`). No instruction encouraging arbitrary literals was found in that file. ESLint and a lint-staged pre-commit hook already exist (`eslint.config.js:1`; `.husky/pre-commit:1`; `package.json:10`). Neither the inspected ESLint rules nor package scripts implement this dashboard colour scan. A scoped check can use existing infrastructure without adding a dependency.

No screenshot runner, Storybook, or kitchen-sink artifact was located in the tracked source/config path inventory or package scripts inspected. A kitchen-sink visual gate is the skill's compatible fallback; installing a screenshot runner is unnecessary for this change. This is an inventory finding, not proof about external tooling.

## Charges

1. **C1 — Bypassed semantic tokens.** `src/pages/dashboard.astro:9` hardcodes panel colours; lines 10, 13, 14, 16, 19, and 26 repeat palette styling, while line 8 uses the fixed gradient from `src/styles/global.css:114`. Users receive a surface that does not consistently follow theme values. Map these uses to the existing semantic roles before changing palette or layout.
2. **C2 — Bypassed shared action primitive.** `src/pages/dashboard.astro:19` and `:26` rebuild action styling already supplied by `src/components/ui/button.tsx:8`. Users receive actions whose interaction treatment can drift from shared controls. Reuse Button or its exported variants and preserve native link/form semantics.
3. **C3 — Missing shared focus treatment.** The dashboard controls at `src/pages/dashboard.astro:17` and `:24` declare no focus-visible treatment, whereas Button's base provides ring-token classes (`src/components/ui/button.tsx:8`). Keyboard users do not receive the shared focus contract. This does not prove browser focus is invisible; verify the actual ring in the visual gate.
4. **C4 — Anonymous-entry presentation bypasses the app shell.** `src/lib/contracts/http.ts:24` emits a standalone unstyled document. Signed-out visitors arriving directly receive a visually disconnected sign-in prompt. Improve presentation for the dashboard while preserving 401, sign-in affordance, cache policy, and API JSON behavior; avoid expanding the restyle to other views through this shared helper without an explicit decision.
5. **C5 — Contract lacks a persistent guard.** `AGENTS.md:1` supplies workflow routing but no concrete token/component locations or screenshot-state gate; `eslint.config.js:1` has no scoped literal-colour rule. Subsequent agent changes can reintroduce inconsistent presentation for users. Add a short project UI rule outside the managed block and a scoped check through the existing lint/hook infrastructure during implementation.

These charges are research inputs, not approved implementation decisions. If planning defers a charge, retain its ID and reason.

## State Coverage and Planning Handoff

- **Default:** rendered source exists; authenticated screenshot remains missing (`src/pages/dashboard.astro:7`).
- **Hover:** palette-based hover styles exist on the anchor and signout button; migrate to shared token treatment and demonstrate (`:19`, `:26`).
- **Focus-visible:** shared treatment is absent from these local controls; verify keyboard order, accessible names, and ring contrast after reuse (`:17`, `:24`).
- **Disabled:** no dashboard disabled branch exists in the inspected markup; decide applicability for native actions before adding behavior (`:17–29`).
- **Error:** no dashboard action-error branch exists; signout handling must be assessed before promising an error UI (`src/pages/api/auth/signout.ts:4–9`).
- **Empty:** contract-data empty state may be N/A because this dashboard reads user identity rather than records (`src/pages/dashboard.astro:4–16`). Do not add contract queries merely to fill the matrix.
- **Loading:** no client-side dashboard fetch or pending branch is present in this file; decide whether native navigation/form pending behavior needs enhancement or a justified N/A (`src/pages/dashboard.astro:1–33`).

Plan phases in the UI skill's order: environment/library, token values, one view, states. Retain the existing system, capture chosen raw values/provenance in the change folder when selecting values, and avoid a second primitive library. Demonstrate applicable states at desktop and one mobile width; exercise light/dark values if supported in the gate. Existing `.dark` token definitions do not establish a functioning theme toggle. A screenshot and contrast review remain required evidence.

## Architecture Insights

The dashboard's current source is a small navigation surface, not a record dashboard. Expanding it with cards, statistics, or collection fetching would introduce functionality beyond this audit. Shared CSS and the anonymous helper affect other routes, so scope changes carefully. Preserve the Layout draft lifecycle, authenticated identity, private caching, and anonymous denial contract.

## Historical Context

The archived implementation contract explicitly required page 401 with a sign-in link (`context/archive/2026-10-29-save-insurance-contract/plan.md:97`). Current source and smoke expectations support that requirement (`scripts/smoke.mjs:46`; `tests/contracts/http.test.ts:46`). Earlier redirect descriptions in the roadmap/archive baseline are historical, not current routing behavior. The pre-audit's visual disconnection finding remains valid; it does not justify replacing 401 with a redirect.

## Related Research

No prior research.md was located in the inspected active/archive change inventory. The archived contract plan supplies relevant authentication constraints instead.

## Code References

- `src/pages/dashboard.astro:2` — view imports and markup.
- `src/styles/global.css:6` — token values, publication, fixed cosmic utility.
- `src/components/ui/button.tsx:8` — shared action interaction contract.
- `src/lib/contracts/http.ts:18` — anonymous page/API responses.
- `src/middleware.ts:18` — protected entry and private caching.
- `src/layouts/Layout.astro:46` — user-bound draft lifecycle.
- `src/pages/api/auth/signin.ts:19` — successful sign-in destination.
- `components.json:8` — existing shadcn source configuration.

## Open Questions and Evidence Limits

- Confirm whether login should continue landing at `/`; no redirect change is authorized by this research.
- Choose token values or retain the starter palette during planning; no motif has been selected.
- Decide disabled/loading/error applicability without inventing collection data or changing authentication behavior.
- Obtain authenticated desktop/mobile screenshots, keyboard interaction, theme and contrast evidence. Browser inspection failed before a usable session; no visual pass is claimed.
- Confirm Astro integration of shared Button/variants in the implementation render loop.

## Research Verification

Two read-only investigations covered tokens/components and entry/states. The primary agent inspected decisive source paths, existing lint infrastructure, metadata, and the anonymous live response. No build or test suite was run: the bounded runtime question was answered by an unauthenticated GET. Source evidence refers to the local working tree at the metadata commit; unrelated instruction/toolkit changes were already present. No remote commit links are asserted. No structured facts companion was requested; the JSON consistency check is not applicable. Quantitative statements are scoped to named files and the specified regex.
