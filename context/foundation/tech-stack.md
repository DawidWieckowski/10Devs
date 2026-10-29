---
starter_id: 10x-astro-starter
package_manager: npm
project_name: 10-devs
hints:
  language_family: js
  team_size: solo
  deployment_target: cloudflare-workers
  ci_provider: github-actions
  ci_default_flow: auto-deploy-on-merge
  bootstrapper_confidence: first-class
  path_taken: standard
  quality_override: false
  self_check_answers: null
  has_auth: true
  has_payments: false
  has_realtime: false
  has_ai: false
  has_background_jobs: true
---

## Why this stack

The recommended TypeScript starter was accepted for a small CRM with a three-week MVP built after hours at eight hours per week. Astro, React, TypeScript, and Supabase provide the application foundation, authentication, and PostgreSQL database. The registry marks this starter as passing all four agent-friendly quality gates. Deployment targets Cloudflare Workers, with GitHub Actions and automatic deployment after merging to main. Scheduled invoice generation and recovery of missed periods require additional scheduler setup; this requirement remains in scope and is recorded as background work. Payment processing, realtime updates, and AI are outside the MVP. Scaffolding confidence is first-class: the starter has a registered CLI, but has not been battle-tested end to end, so occasional manual steps may be needed.
