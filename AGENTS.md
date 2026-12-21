<!-- BEGIN @przeprogramowani/10x-cli -->

## 10xDevs AI Toolkit - Module 3, Lesson 5 (Debugging)

Turn a failure into a fix the agent can defend: evidence first, then a failing test, then the fix.

```
signal (monitoring | log | flaky E2E | stack trace) -> gather evidence -> reproduce -> failing test -> fix -> verify
```

### Task Router - Where to start

| Skill | Use it when |
| --- | --- |
| `/10x-frame` | The report arrives as "bug + proposed fix". Check that the observed symptom and the stated cause actually match before anyone fixes anything. |
| `/10x-new` -> `/10x-research` -> `/10x-plan` -> `/10x-implement` | The fix is more than a one-liner. Research collects the evidence; the plan starts with the failing regression test. |
| `/10x-tdd` | Writing the regression test that reproduces the bug before the fix. |
| `/10x-e2e` | The bug only shows up in the running app. Reproduce it in the browser and keep that test. |
| `/10x-observability-audit` | Errors are missing, noisy or impossible to diagnose in production. It audits the critical flows for code that hides failures and writes a dated report under `context/audits/observability/`. Use `--verify <report>` to re-check an earlier report after fixes. |

### Hard rules

- **Evidence before a hypothesis.** Use what the error tracker, the logs, a reproduction and the code each show. Never guess a cause from the stack trace alone.
- **The bug becomes a failing test first.** The fix is done when that test goes from red to green and stays in the suite.
- **Never hide the evidence.** No empty `catch`, no ignored promise rejections, no failures turned into redirects or `200`s, no dropped error causes. If the fix needs a `catch`, it logs or reports the error with its cause.
- **Fix the cause, not the test.** Don't edit an assertion to match the new behaviour unless the requirement itself changed.

### Lesson boundaries

- `/10x-observability-audit` reads code and writes a report. It never changes the audited code. Fixing what it finds goes through the change chain.
- Choosing a monitoring vendor is `/10x-infra-research`, not this lesson.

<!-- END @przeprogramowani/10x-cli -->

## Diagnostic privacy

- Preserve the existing R6 privacy assertions. Report useful bounded diagnostic categories; invoice replacement uses the existing operation/stage/category/status allowlist. Never log or export raw provider messages/details/causes, SQL, entity/customer identifiers, auth tokens, cookies or headers. The managed toolkit's cause-reporting rule does not override this privacy boundary.
- Treat fake-ingest/probe captures as private test material: filtering headers does not sanitize request URLs or bodies. Use owned synthetic data and inspect/redact captures before sharing.

## Project file locations

- Save durable project files, deliverables, plans, research, and reports in the project repository, using the appropriate existing folder and canonical path.
- Use `context/foundation/` for cross-change guides and `context/changes/<change-id>/` for change-specific documents. Preserve archive immutability.
- Do not redirect project files to session artifact directories or other external folders unless the user explicitly requests that destination.


## Dashboard UI contract

- Semantic values live in `src/styles/global.css` (`:root`, `.dark`, and `@theme inline`). Dashboard presentation defaults to the existing dark tokens; do not change shared values to restyle one view.
- Check `src/components/ui` before creating a primitive. Reuse its components or exported variants; add missing shadcn primitives through `npx shadcn add <name>`. Do not initialize a second system.
- Use semantic tokens and the existing spacing, typography, and radius scales in views. Do not use literal colours or arbitrary values in dashboard presentation.
- The development-only state preview is `/dev/dashboard-ui` (`src/pages/dev/dashboard-ui.astro`). Review light/dark default, hover, and keyboard focus at desktop and mobile widths, with explicit reasons for N/A states. Keep preview controls free of real navigation and signout requests.
- Run `npm run check:dashboard-ui` after changing the dashboard page, `src/components/dashboard`, or its preview. The same scoped check runs with lint and pre-commit. Screenshot and contrast evidence belongs in `context/changes/dashboard-design-contract/verification.md` and its `screenshots/` directory.
