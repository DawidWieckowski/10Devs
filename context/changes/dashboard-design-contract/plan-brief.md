# Dashboard Design Contract — Plan Brief

> Full plan: `context/changes/dashboard-design-contract/plan.md`
> Research: `context/changes/dashboard-design-contract/research.md`

## What & Why

Make the dashboard a consistent, readable entry screen using the existing design system. After successful sign-in, users will arrive directly at `/dashboard`.

## Starting Point

The dashboard currently uses cosmic colours and hand-built action styles despite existing semantic tokens and Button variants. Anonymous access returns an unstyled HTTP 401 document; successful sign-in currently redirects to `/`.

## Desired End State

Users see neutral, responsive surfaces, their identity, a primary Open contracts link, and secondary Sign out action. Signed-out visitors see a styled sign-in prompt with HTTP 401. Keyboard interaction and light/dark token rendering have screenshot and contrast evidence.

## Key Decisions Made

| Decision | Choice | Why | Source |
| --- | --- | --- | --- |
| Palette | Retain existing neutral values; dashboard defaults to dark | Reuse the current contract and limit shared impact | Plan |
| Login destination | Successful sign-in redirects to `/dashboard` | Make dashboard the immediate entry view | Plan |
| Native actions | Keep navigation and signout native | Avoid adding client pending/error state | Plan |
| Anonymous entry | Style dashboard 401; preserve cache and API semantics | Improve presentation without weakening access control | Research / Plan |
| Components | Existing Button/variants | Share interaction treatment and avoid a second primitive | Research |
| Visual gate | Development-only kitchen sink and route screenshots | Demonstrate states without adding a screenshot runner | Plan |

## Scope

**In scope:** dashboard presentation, dashboard-only anonymous branch, successful-login redirect and smoke expectation, token snapshot, state evidence, project UI rule, and scoped scan.

**Out of scope:** other-view restyling, contract data/statistics, new dependencies, production theme toggle, signout feedback, failed-login changes, migrations, and deployment. Signout continues redirecting to `/`.

## Architecture / Approach

Extract a small dashboard presentation component used by the real route and a development-only preview. Consume existing semantic roles and shared action styling. Let only the real dashboard page handle its anonymous 401 presentation; retain shared denial handling for other protected routes. Preserve Layout's draft lifecycle.

## Phases at a Glance

| Phase | What it delivers | Key risk |
| --- | --- | --- |
| 1. Environment and shared controls | Baseline and confirmed integration | Browser inspection remains unavailable |
| 2. Token values | Existing values deposited with provenance | Accidentally changing other views through shared CSS |
| 3. Dashboard and entry flow | Token-based screen, styled 401, login to `/dashboard` | Weakening middleware or changing unrelated redirects |
| 4. States and guardrails | Screenshots, state matrix, rule and lint/hook scan | Mistaking unverified visuals for completion |

**Prerequisites:** working local app/provider binding, a confirmed local fixture for auth smoke, and browser access for screenshot/manual gates.
**Estimated effort:** a small multi-file change across four gated phases; browser recovery may dominate elapsed time.

## Open Risks & Assumptions

- Browser inspection failed during research; screenshot criteria remain pending until actual evidence is available.
- Verify Astro/React shared-control rendering; do not assume asChild handles Astro children.
- Middleware must preserve 401, private/no-store, and no identity disclosure for anonymous access.
- Development preview must return 404 outside development and cannot trigger real signout.

## Success Criteria (Summary)

- Successful sign-in lands on `/dashboard`; native navigation, signout, refresh, and anonymous denial still work.
- Scoped view files have zero scan matches and use existing tokens/shared controls.
- Default, hover, and focus-visible are demonstrated at desktop/mobile widths in both token themes; disabled, in-place error, record-empty, and loading are N/A with documented native-scope reasons.
- Visual and contrast evidence passes review; existing checks plus the new scoped guard pass.

## References

- `context/changes/dashboard-design-contract/research.md`
- `context/changes/dashboard-design-contract/plan.md`
- `.agents/skills/10x-ui/SKILL.md`
