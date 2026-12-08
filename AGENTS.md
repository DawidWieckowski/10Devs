<!-- BEGIN @przeprogramowani/10x-cli -->

## 10xDevs AI Toolkit - Module 2, Lesson 5 (10xDevs 4.0 UI)

**For UI work on a view that already renders, start with `/10x-ui <view>`.** It is the
entry point: a short pre-audit, a suggested change-id and the `/10x-new` command for you to
run, then the audit brief for `/10x-research`. The visual change goes through the same chain
as any other change (`/10x-new` → `/10x-research` → `/10x-plan` → `/10x-implement` →
`/10x-impl-review`); `/10x-ui <change-id>` resumes at the first step not yet done. It carries
the rules:
when to start and which view, the audit into charges, the design-system contract as
this repo realises it, the component states, the screenshot gate, and the rule that
keeps the next agent on the contract. Its `references/` hold the quality checklist.

Building a view for the first time is not a `/10x-ui` job — build it through the
ordinary chain, then come back to it with `/10x-ui`.

<!-- END @przeprogramowani/10x-cli -->

## Dashboard UI contract

- Semantic values live in `src/styles/global.css` (`:root`, `.dark`, and `@theme inline`). Dashboard presentation defaults to the existing dark tokens; do not change shared values to restyle one view.
- Check `src/components/ui` before creating a primitive. Reuse its components or exported variants; add missing shadcn primitives through `npx shadcn add <name>`. Do not initialize a second system.
- Use semantic tokens and the existing spacing, typography, and radius scales in views. Do not use literal colours or arbitrary values in dashboard presentation.
- The development-only state preview is `/dev/dashboard-ui` (`src/pages/dev/dashboard-ui.astro`). Review light/dark default, hover, and keyboard focus at desktop and mobile widths, with explicit reasons for N/A states. Keep preview controls free of real navigation and signout requests.
- Run `npm run check:dashboard-ui` after changing the dashboard page, `src/components/dashboard`, or its preview. The same scoped check runs with lint and pre-commit. Screenshot and contrast evidence belongs in `context/changes/dashboard-design-contract/verification.md` and its `screenshots/` directory.
