---
change_id: dashboard-design-contract
title: Dashboard design contract
status: impl_reviewed
created: 2026-11-10
updated: 2026-11-10
archived_at: null
---

## Notes

<!-- Free-form notes for this change: links, ad-hoc context, decisions that don't belong in research/frame/plan. -->

Scope: the authenticated dashboard at `/dashboard` (`src/pages/dashboard.astro`), which users reach after login. Keep this change to one view and its global token dependencies.

Design-system variant: the starter already provides semantic tokens, but the dashboard bypasses them. Extend the existing Tailwind v4 and shadcn/ui contract: values in `src/styles/global.css` (`:root` and `.dark`, published through `@theme inline`), shared primitives in `src/components/ui`. Do not introduce a second palette or reinitialize shadcn.

The UI pre-audit found 14 hardcoded-value matches across 7 dashboard lines, no semantic colour-token usages, and no shared-component imports. Research should validate missing tokens, duplicated action styling, keyboard focus, and the standalone anonymous-entry response. Browser inspection failed, so visual findings remain unverified.

Next: `/10x-research dashboard-design-contract`. Record 3–5 source-backed charges under `## Charges`, each with file, line, and user impact. Audit token consumption and literals in both directions, shared-component reuse, and logged-out, empty, and direct-link entry. Carry default, hover, focus-visible, disabled, error, empty, and loading states into planning, with desktop and one mobile screenshot gate and a persistent UI rule.
