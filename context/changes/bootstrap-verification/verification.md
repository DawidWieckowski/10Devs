---
bootstrapped_at: 2026-10-16T17:03:36.5951254Z
starter_id: 10x-astro-starter
starter_name: 10x Astro Starter (Astro + Supabase + Cloudflare)
project_name: 10-devs
language_family: js
package_manager: npm
cwd_strategy: git-clone
bootstrapper_confidence: first-class
phase_3_status: ok
audit_command: npm audit --json
---

## Hand-off

---
starter_id: 10x-astro-starter
package_manager: npm
project_name: 10-devs
hints:
  language_family: js
  team_size: solo
  deployment_target: cloudflare-pages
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

The recommended TypeScript starter was accepted for a small CRM with a three-week MVP built after hours at eight hours per week. Astro, React, TypeScript, and Supabase provide the application foundation, authentication, and PostgreSQL database. The registry marks this starter as passing all four agent-friendly quality gates. Deployment targets Cloudflare Pages, with GitHub Actions and automatic deployment after merging to main. Scheduled invoice generation and recovery of missed periods require additional scheduler setup; this requirement remains in scope and is recorded as background work. Payment processing, realtime updates, and AI are outside the MVP. Scaffolding confidence is first-class: the starter has a registered CLI, but has not been battle-tested end to end, so occasional manual steps may be needed.


## Pre-scaffold verification

| Signal | Value | Severity | Notes |
| --- | --- | --- | --- |
| npm package | not run | n/a | The starter uses git clone, not an npm generator. |
| GitHub repo | przeprogramowani/10x-astro-starter last pushed 2026-09-12T21:16:08Z | fresh | gh was unavailable; the public GitHub REST API succeeded. Within three months of 2026-10-16. |

## Scaffold log

**Resolved invocation**: git clone https://github.com/przeprogramowani/10x-astro-starter .bootstrap-scaffold && cd .bootstrap-scaffold && npm install
**Strategy**: git-clone
**Exit code**: 0
**Files moved**: 22 root entries, including directories and the conflict sibling.
**Conflicts (.scaffold siblings)**: AGENTS.md.scaffold
**.gitignore handling**: moved silently
**.bootstrap-scaffold cleanup**: deleted after removing the cloned .git directory and moving generated entries.

Existing AGENTS.md, .agents/, .10x-cli.json, and context/ were preserved. No local Git repository was initialized. The package name remains the starter default; project_name is hand-off metadata under the bootstrap contract.

Moved entries: .github/, .husky/, .vscode/, node_modules/, public/, scripts/, src/, supabase/, .env.example, .gitignore, .nvmrc, .prettierrc.json, AGENTS.md.scaffold, astro.config.mjs, CLAUDE.md, components.json, eslint.config.js, package-lock.json, package.json, README.md, tsconfig.json, wrangler.jsonc.

Scaffold stdout: Cloning into '.bootstrap-scaffold'...; added 648 packages, and audited 649 packages in 41s; 232 packages are looking for funding; 11 vulnerabilities (2 moderate, 9 high). Exit code: 0.

npm warned that install scripts were not approved for esbuild@0.28.2, workerd@1.20260911.1, and esbuild@0.28.1. No script approvals or audit fixes were applied. Runtime/build readiness has not been verified. Local toolchain: Node v24.22.0, npm v11.19.1; registry recommendation: Node 22.

## Post-scaffold audit

**Tool**: npm audit --json
**Exit code**: 1 (findings are informational for bootstrap).
**Summary**: 0 CRITICAL, 9 HIGH, 2 MODERATE, 0 LOW.
**Direct vs transitive**: direct 0 CRITICAL, 1 HIGH, 0 MODERATE, 0 LOW; remaining affected packages are transitive. Counts represent affected packages, not unique advisory IDs. Fix versions are not specified by boolean fixAvailable values; full fix objects, where supplied, appear below.

### @cloudflare/vite-plugin — HIGH

Installed versions: 1.54.8. Direct: False. Affected range: <=0.0.0-7ae5dd357 || 1.2.3 - 1.63.0 || 2.0.0-beta.sha-238e489d5 - 2.0.0-beta.sha-c82c3efb3. Fix available: true.

Inherited through: miniflare.

Inherited through: wrangler.

### brace-expansion — HIGH

Installed versions: 5.0.9, 1.1.18, 1.1.18. Direct: False. Affected range: <=1.1.20 || 4.0.0 - 5.0.11. Fix available: true.

- brace-expansion: Quadratic-time expansion of the `{a},b}` rewrite causes CPU denial of service — https://github.com/advisories/GHSA-q2hr-2g5m-vwhr; severity: moderate; affected: <1.1.21.

- brace-expansion: Quadratic-time expansion of the `{a},b}` rewrite causes CPU denial of service — https://github.com/advisories/GHSA-q2hr-2g5m-vwhr; severity: moderate; affected: >=4.0.0 <5.0.12.

- brace-expansion: DoS via uncontrolled recursion on nested brace groups causing stack exhaustion — https://github.com/advisories/GHSA-qhr7-859c-m2p7; severity: high; affected: <1.1.20.

- brace-expansion: DoS via uncontrolled recursion on nested brace groups causing stack exhaustion — https://github.com/advisories/GHSA-qhr7-859c-m2p7; severity: high; affected: >=4.0.0 <5.0.11.

- brace-expansion: DoS via uncontrolled recursion in parseCommaParts causing stack exhaustion — https://github.com/advisories/GHSA-6j4f-fj2g-mc7p; severity: high; affected: <1.1.19.

- brace-expansion: DoS via uncontrolled recursion in parseCommaParts causing stack exhaustion — https://github.com/advisories/GHSA-6j4f-fj2g-mc7p; severity: high; affected: >=4.0.0 <5.0.10.

### devalue — HIGH

Installed versions: 5.9.2. Direct: False. Affected range: <=5.9.2. Fix available: true.

- devalue: `stringify`/`uneval` serialize shared memory — https://github.com/advisories/GHSA-j22f-vq7h-c4qm; severity: high; affected: >=5.1.0 <=5.9.2.

- devalue: Residual sparse-array CPU amplification in uneval — https://github.com/advisories/GHSA-hx4r-w6wj-j8fg; severity: moderate; affected: <=5.9.2.

- devalue: Repeated primitive strings cause quadratic expansion in uneval — https://github.com/advisories/GHSA-mcm9-63f2-9j32; severity: high; affected: <=5.9.2.

- devalue: Sparse arrays emitted by uneval cause eager allocation when evaluated — https://github.com/advisories/GHSA-wf3x-273g-mvxv; severity: low; affected: >=1.0.0 <=5.9.2.

- devalue: stringifyAsync can cause an unhandled rejection despite a caught returned promise — https://github.com/advisories/GHSA-x5rw-q4pp-hg5g; severity: high; affected: >=5.8.0 <=5.9.2.

- devalue: Malformed null-prototype object keys bypass __proto__ rejection via property-key coercion — https://github.com/advisories/GHSA-4q55-j62x-fr9h; severity: moderate; affected: <=5.9.2.

### fast-uri — MODERATE

Installed versions: 3.1.7. Direct: False. Affected range: 3.0.0 - 3.1.7. Fix available: true.

- fast-uri vulnerable to inconsistent host case normalization via percent-encoded octets — https://github.com/advisories/GHSA-hrr3-gc8f-f4qj; severity: moderate; affected: >=3.0.0 <3.1.8.

### http-cache-semantics — HIGH

Installed versions: 4.2.0. Direct: False. Affected range: <=4.2.0. Fix available: true.

- http-cache-semantics max-stale handling can disclose cross-user cached responses — https://github.com/advisories/GHSA-ch52-4w7c-c8xp; severity: high; affected: <=4.2.0.

### miniflare — HIGH

Installed versions: 5.20260911.0-alpha. Direct: False. Affected range: <=0.0.0-fec45ed61 || 4.20250508.3 - 5.20261006.0-alpha. Fix available: true.

Inherited through: sharp.

Inherited through: undici.

### sharp — HIGH

Installed versions: 0.35.4. Direct: False. Affected range: <0.35.5. Fix available: true.

- sharp : Vulnerability in librsvg dependency CVE-2026-96889 — https://github.com/advisories/GHSA-wq5f-xc86-pv6w; severity: high; affected: <0.35.5.

### smol-toml — MODERATE

Installed versions: 1.8.0. Direct: False. Affected range: <=1.8.0. Fix available: true.

- smol-toml: Quadratic-time parse() from parseKey rescanning to end of document on each key line — https://github.com/advisories/GHSA-r4xh-jqrq-34v2; severity: moderate; affected: <=1.8.0.

### source-map-js — HIGH

Installed versions: 1.2.1. Direct: False. Affected range: 1.0.0 - 1.2.1. Fix available: true.

- source-map-js allows event-loop denial of service through indexed source-map section offsets — https://github.com/advisories/GHSA-68fv-2mgg-jv7q; severity: high; affected: >=1.0.0 <1.2.2.

### undici — HIGH

Installed versions: 7.29.0. Direct: False. Affected range: 7.0.0 - 7.29.0. Fix available: true.

- undici vulnerable to Denial of Service via unhandled error in WebSocket permessage-deflate decompression — https://github.com/advisories/GHSA-3wwx-pv8p-q78v; severity: moderate; affected: >=7.28.0 <7.29.1.

- undici vulnerable to Denial of Service via orphaned RetryHandler response body — https://github.com/advisories/GHSA-pmjh-fq2x-6v4x; severity: moderate; affected: >=7.11.0 <7.29.1.

- undici vulnerable to downstream response splitting via retry interceptor — https://github.com/advisories/GHSA-r53p-7pc4-xj5r; severity: low; affected: >=7.0.0 <7.29.1.

- undici vulnerable to Denial of Service via unrequested WebSocket subprotocol — https://github.com/advisories/GHSA-rfgv-xxqx-mfg5; severity: high; affected: >=7.0.0 <7.29.1.

- undici vulnerable to Denial of Service via unbounded decompression of compressed responses — https://github.com/advisories/GHSA-3xpg-4rpp-hhhm; severity: moderate; affected: >=7.15.0 <7.29.1.

- undici vulnerable to cross-user cookie disclosure via Set-Cookie caching in shared caches — https://github.com/advisories/GHSA-2jfj-6hjv-fm6j; severity: moderate; affected: >=7.0.0 <7.29.1.

- undici vulnerable to response truncation via oversized chunked responses in the dump interceptor — https://github.com/advisories/GHSA-2gqq-gqf2-x968; severity: low; affected: >=7.1.0 <7.29.1.

- undici vulnerable to TLS certificate validation bypass via dropped connect options in BalancedPool — https://github.com/advisories/GHSA-w293-vg96-wgc3; severity: high; affected: >=7.24.1 <7.29.1.

- undici vulnerable to caching and replay of unsafe HTTP method responses — https://github.com/advisories/GHSA-8436-99hf-9mmv; severity: low; affected: >=7.0.0 <7.29.1.

- undici vulnerable to Denial of Service via WebSocketStream unclean close — https://github.com/advisories/GHSA-rx4f-c7p8-82vq; severity: moderate; affected: >=7.0.0 <7.29.1.

### wrangler — HIGH

Installed versions: 4.131.1. Direct: True. Affected range: <=0.0.0-7ae5dd357 || 4.16.0 - 4.148.0. Fix available: true.

Inherited through: miniflare.

### Full raw audit output

```json
{
  "auditReportVersion": 2,
  "vulnerabilities": {
    "@cloudflare/vite-plugin": {
      "name": "@cloudflare/vite-plugin",
      "severity": "high",
      "isDirect": false,
      "via": [
        "miniflare",
        "wrangler"
      ],
      "effects": [],
      "range": "<=0.0.0-7ae5dd357 || 1.2.3 - 1.63.0 || 2.0.0-beta.sha-238e489d5 - 2.0.0-beta.sha-c82c3efb3",
      "nodes": [
        "node_modules/@cloudflare/vite-plugin"
      ],
      "fixAvailable": true
    },
    "brace-expansion": {
      "name": "brace-expansion",
      "severity": "high",
      "isDirect": false,
      "via": [
        {
          "source": 1240100,
          "name": "brace-expansion",
          "dependency": "brace-expansion",
          "title": "brace-expansion: Quadratic-time expansion of the `{a},b}` rewrite causes CPU denial of service",
          "url": "https://github.com/advisories/GHSA-q2hr-2g5m-vwhr",
          "severity": "moderate",
          "cwe": [
            "CWE-400",
            "CWE-407"
          ],
          "cvss": {
            "score": 5.3,
            "vectorString": "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:L"
          },
          "range": "<1.1.21"
        },
        {
          "source": 1240103,
          "name": "brace-expansion",
          "dependency": "brace-expansion",
          "title": "brace-expansion: Quadratic-time expansion of the `{a},b}` rewrite causes CPU denial of service",
          "url": "https://github.com/advisories/GHSA-q2hr-2g5m-vwhr",
          "severity": "moderate",
          "cwe": [
            "CWE-400",
            "CWE-407"
          ],
          "cvss": {
            "score": 5.3,
            "vectorString": "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:L"
          },
          "range": ">=4.0.0 <5.0.12"
        },
        {
          "source": 1240104,
          "name": "brace-expansion",
          "dependency": "brace-expansion",
          "title": "brace-expansion: DoS via uncontrolled recursion on nested brace groups causing stack exhaustion",
          "url": "https://github.com/advisories/GHSA-qhr7-859c-m2p7",
          "severity": "high",
          "cwe": [
            "CWE-400",
            "CWE-674"
          ],
          "cvss": {
            "score": 7.5,
            "vectorString": "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:H"
          },
          "range": "<1.1.20"
        },
        {
          "source": 1240107,
          "name": "brace-expansion",
          "dependency": "brace-expansion",
          "title": "brace-expansion: DoS via uncontrolled recursion on nested brace groups causing stack exhaustion",
          "url": "https://github.com/advisories/GHSA-qhr7-859c-m2p7",
          "severity": "high",
          "cwe": [
            "CWE-400",
            "CWE-674"
          ],
          "cvss": {
            "score": 7.5,
            "vectorString": "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:H"
          },
          "range": ">=4.0.0 <5.0.11"
        },
        {
          "source": 1240108,
          "name": "brace-expansion",
          "dependency": "brace-expansion",
          "title": "brace-expansion: DoS via uncontrolled recursion in parseCommaParts causing stack exhaustion",
          "url": "https://github.com/advisories/GHSA-6j4f-fj2g-mc7p",
          "severity": "high",
          "cwe": [
            "CWE-400",
            "CWE-674"
          ],
          "cvss": {
            "score": 7.5,
            "vectorString": "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:H"
          },
          "range": "<1.1.19"
        },
        {
          "source": 1240111,
          "name": "brace-expansion",
          "dependency": "brace-expansion",
          "title": "brace-expansion: DoS via uncontrolled recursion in parseCommaParts causing stack exhaustion",
          "url": "https://github.com/advisories/GHSA-6j4f-fj2g-mc7p",
          "severity": "high",
          "cwe": [
            "CWE-400",
            "CWE-674"
          ],
          "cvss": {
            "score": 7.5,
            "vectorString": "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:H"
          },
          "range": ">=4.0.0 <5.0.10"
        }
      ],
      "effects": [],
      "range": "<=1.1.20 || 4.0.0 - 5.0.11",
      "nodes": [
        "node_modules/brace-expansion",
        "node_modules/eslint-plugin-jsx-a11y/node_modules/brace-expansion",
        "node_modules/eslint-plugin-react/node_modules/brace-expansion"
      ],
      "fixAvailable": true
    },
    "devalue": {
      "name": "devalue",
      "severity": "high",
      "isDirect": false,
      "via": [
        {
          "source": 1240870,
          "name": "devalue",
          "dependency": "devalue",
          "title": "devalue: `stringify`/`uneval` serialize shared memory",
          "url": "https://github.com/advisories/GHSA-j22f-vq7h-c4qm",
          "severity": "high",
          "cwe": [
            "CWE-200",
            "CWE-226"
          ],
          "cvss": {
            "score": 7.5,
            "vectorString": "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:N/A:N"
          },
          "range": ">=5.1.0 <=5.9.2"
        },
        {
          "source": 1240871,
          "name": "devalue",
          "dependency": "devalue",
          "title": "devalue: Residual sparse-array CPU amplification in uneval",
          "url": "https://github.com/advisories/GHSA-hx4r-w6wj-j8fg",
          "severity": "moderate",
          "cwe": [
            "CWE-400",
            "CWE-407"
          ],
          "cvss": {
            "score": 0,
            "vectorString": null
          },
          "range": "<=5.9.2"
        },
        {
          "source": 1240872,
          "name": "devalue",
          "dependency": "devalue",
          "title": "devalue: Repeated primitive strings cause quadratic expansion in uneval",
          "url": "https://github.com/advisories/GHSA-mcm9-63f2-9j32",
          "severity": "high",
          "cwe": [
            "CWE-400",
            "CWE-409"
          ],
          "cvss": {
            "score": 0,
            "vectorString": null
          },
          "range": "<=5.9.2"
        },
        {
          "source": 1240873,
          "name": "devalue",
          "dependency": "devalue",
          "title": "devalue: Sparse arrays emitted by uneval cause eager allocation when evaluated",
          "url": "https://github.com/advisories/GHSA-wf3x-273g-mvxv",
          "severity": "low",
          "cwe": [
            "CWE-400",
            "CWE-789"
          ],
          "cvss": {
            "score": 0,
            "vectorString": null
          },
          "range": ">=1.0.0 <=5.9.2"
        },
        {
          "source": 1240874,
          "name": "devalue",
          "dependency": "devalue",
          "title": "devalue: stringifyAsync can cause an unhandled rejection despite a caught returned promise",
          "url": "https://github.com/advisories/GHSA-x5rw-q4pp-hg5g",
          "severity": "high",
          "cwe": [
            "CWE-248",
            "CWE-755"
          ],
          "cvss": {
            "score": 0,
            "vectorString": null
          },
          "range": ">=5.8.0 <=5.9.2"
        },
        {
          "source": 1240875,
          "name": "devalue",
          "dependency": "devalue",
          "title": "devalue: Malformed null-prototype object keys bypass __proto__ rejection via property-key coercion",
          "url": "https://github.com/advisories/GHSA-4q55-j62x-fr9h",
          "severity": "moderate",
          "cwe": [
            "CWE-1321"
          ],
          "cvss": {
            "score": 0,
            "vectorString": null
          },
          "range": "<=5.9.2"
        }
      ],
      "effects": [],
      "range": "<=5.9.2",
      "nodes": [
        "node_modules/devalue"
      ],
      "fixAvailable": true
    },
    "fast-uri": {
      "name": "fast-uri",
      "severity": "moderate",
      "isDirect": false,
      "via": [
        {
          "source": 1240091,
          "name": "fast-uri",
          "dependency": "fast-uri",
          "title": "fast-uri vulnerable to inconsistent host case normalization via percent-encoded octets",
          "url": "https://github.com/advisories/GHSA-hrr3-gc8f-f4qj",
          "severity": "moderate",
          "cwe": [
            "CWE-178"
          ],
          "cvss": {
            "score": 4.8,
            "vectorString": "CVSS:3.1/AV:N/AC:H/PR:N/UI:N/S:U/C:L/I:L/A:N"
          },
          "range": ">=3.0.0 <3.1.8"
        }
      ],
      "effects": [],
      "range": "3.0.0 - 3.1.7",
      "nodes": [
        "node_modules/fast-uri"
      ],
      "fixAvailable": true
    },
    "http-cache-semantics": {
      "name": "http-cache-semantics",
      "severity": "high",
      "isDirect": false,
      "via": [
        {
          "source": 1240991,
          "name": "http-cache-semantics",
          "dependency": "http-cache-semantics",
          "title": "http-cache-semantics max-stale handling can disclose cross-user cached responses",
          "url": "https://github.com/advisories/GHSA-ch52-4w7c-c8xp",
          "severity": "high",
          "cwe": [
            "CWE-524"
          ],
          "cvss": {
            "score": 7.5,
            "vectorString": "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:N/A:N"
          },
          "range": "<=4.2.0"
        }
      ],
      "effects": [],
      "range": "<=4.2.0",
      "nodes": [
        "node_modules/http-cache-semantics"
      ],
      "fixAvailable": true
    },
    "miniflare": {
      "name": "miniflare",
      "severity": "high",
      "isDirect": false,
      "via": [
        "sharp",
        "undici"
      ],
      "effects": [
        "@cloudflare/vite-plugin",
        "wrangler"
      ],
      "range": "<=0.0.0-fec45ed61 || 4.20250508.3 - 5.20261006.0-alpha",
      "nodes": [
        "node_modules/miniflare"
      ],
      "fixAvailable": true
    },
    "sharp": {
      "name": "sharp",
      "severity": "high",
      "isDirect": false,
      "via": [
        {
          "source": 1241331,
          "name": "sharp",
          "dependency": "sharp",
          "title": "sharp : Vulnerability in librsvg dependency CVE-2026-96889",
          "url": "https://github.com/advisories/GHSA-wq5f-xc86-pv6w",
          "severity": "high",
          "cwe": [
            "CWE-416",
            "CWE-1395"
          ],
          "cvss": {
            "score": 0,
            "vectorString": null
          },
          "range": "<0.35.5"
        }
      ],
      "effects": [
        "miniflare"
      ],
      "range": "<0.35.5",
      "nodes": [
        "node_modules/sharp"
      ],
      "fixAvailable": true
    },
    "smol-toml": {
      "name": "smol-toml",
      "severity": "moderate",
      "isDirect": false,
      "via": [
        {
          "source": 1241205,
          "name": "smol-toml",
          "dependency": "smol-toml",
          "title": "smol-toml: Quadratic-time parse() from parseKey rescanning to end of document on each key line",
          "url": "https://github.com/advisories/GHSA-r4xh-jqrq-34v2",
          "severity": "moderate",
          "cwe": [
            "CWE-407"
          ],
          "cvss": {
            "score": 5.3,
            "vectorString": "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:L"
          },
          "range": "<=1.8.0"
        }
      ],
      "effects": [],
      "range": "<=1.8.0",
      "nodes": [
        "node_modules/smol-toml"
      ],
      "fixAvailable": true
    },
    "source-map-js": {
      "name": "source-map-js",
      "severity": "high",
      "isDirect": false,
      "via": [
        {
          "source": 1241209,
          "name": "source-map-js",
          "dependency": "source-map-js",
          "title": "source-map-js allows event-loop denial of service through indexed source-map section offsets",
          "url": "https://github.com/advisories/GHSA-68fv-2mgg-jv7q",
          "severity": "high",
          "cwe": [
            "CWE-1284"
          ],
          "cvss": {
            "score": 7.5,
            "vectorString": "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:H"
          },
          "range": ">=1.0.0 <1.2.2"
        }
      ],
      "effects": [],
      "range": "1.0.0 - 1.2.1",
      "nodes": [
        "node_modules/source-map-js"
      ],
      "fixAvailable": true
    },
    "undici": {
      "name": "undici",
      "severity": "high",
      "isDirect": false,
      "via": [
        {
          "source": 1239933,
          "name": "undici",
          "dependency": "undici",
          "title": "undici vulnerable to Denial of Service via unhandled error in WebSocket permessage-deflate decompression",
          "url": "https://github.com/advisories/GHSA-3wwx-pv8p-q78v",
          "severity": "moderate",
          "cwe": [
            "CWE-248"
          ],
          "cvss": {
            "score": 5.9,
            "vectorString": "CVSS:3.1/AV:N/AC:H/PR:N/UI:N/S:U/C:N/I:N/A:H"
          },
          "range": ">=7.28.0 <7.29.1"
        },
        {
          "source": 1240036,
          "name": "undici",
          "dependency": "undici",
          "title": "undici vulnerable to Denial of Service via orphaned RetryHandler response body",
          "url": "https://github.com/advisories/GHSA-pmjh-fq2x-6v4x",
          "severity": "moderate",
          "cwe": [
            "CWE-772"
          ],
          "cvss": {
            "score": 5.9,
            "vectorString": "CVSS:3.1/AV:N/AC:H/PR:N/UI:N/S:U/C:N/I:N/A:H"
          },
          "range": ">=7.11.0 <7.29.1"
        },
        {
          "source": 1240038,
          "name": "undici",
          "dependency": "undici",
          "title": "undici vulnerable to downstream response splitting via retry interceptor",
          "url": "https://github.com/advisories/GHSA-r53p-7pc4-xj5r",
          "severity": "low",
          "cwe": [
            "CWE-444"
          ],
          "cvss": {
            "score": 3.7,
            "vectorString": "CVSS:3.1/AV:N/AC:H/PR:N/UI:N/S:U/C:N/I:L/A:N"
          },
          "range": ">=7.0.0 <7.29.1"
        },
        {
          "source": 1240041,
          "name": "undici",
          "dependency": "undici",
          "title": "undici vulnerable to Denial of Service via unrequested WebSocket subprotocol",
          "url": "https://github.com/advisories/GHSA-rfgv-xxqx-mfg5",
          "severity": "high",
          "cwe": [
            "CWE-248",
            "CWE-252"
          ],
          "cvss": {
            "score": 7.5,
            "vectorString": "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:H"
          },
          "range": ">=7.0.0 <7.29.1"
        },
        {
          "source": 1240044,
          "name": "undici",
          "dependency": "undici",
          "title": "undici vulnerable to Denial of Service via unbounded decompression of compressed responses",
          "url": "https://github.com/advisories/GHSA-3xpg-4rpp-hhhm",
          "severity": "moderate",
          "cwe": [
            "CWE-770"
          ],
          "cvss": {
            "score": 5.9,
            "vectorString": "CVSS:3.1/AV:N/AC:H/PR:N/UI:N/S:U/C:N/I:N/A:H"
          },
          "range": ">=7.15.0 <7.29.1"
        },
        {
          "source": 1240046,
          "name": "undici",
          "dependency": "undici",
          "title": "undici vulnerable to cross-user cookie disclosure via Set-Cookie caching in shared caches",
          "url": "https://github.com/advisories/GHSA-2jfj-6hjv-fm6j",
          "severity": "moderate",
          "cwe": [
            "CWE-200",
            "CWE-524"
          ],
          "cvss": {
            "score": 6.5,
            "vectorString": "CVSS:3.1/AV:N/AC:H/PR:N/UI:N/S:U/C:H/I:L/A:N"
          },
          "range": ">=7.0.0 <7.29.1"
        },
        {
          "source": 1240048,
          "name": "undici",
          "dependency": "undici",
          "title": "undici vulnerable to response truncation via oversized chunked responses in the dump interceptor",
          "url": "https://github.com/advisories/GHSA-2gqq-gqf2-x968",
          "severity": "low",
          "cwe": [
            "CWE-20",
            "CWE-248"
          ],
          "cvss": {
            "score": 3.7,
            "vectorString": "CVSS:3.1/AV:N/AC:H/PR:N/UI:N/S:U/C:N/I:L/A:N"
          },
          "range": ">=7.1.0 <7.29.1"
        },
        {
          "source": 1240050,
          "name": "undici",
          "dependency": "undici",
          "title": "undici vulnerable to TLS certificate validation bypass via dropped connect options in BalancedPool",
          "url": "https://github.com/advisories/GHSA-w293-vg96-wgc3",
          "severity": "high",
          "cwe": [
            "CWE-295"
          ],
          "cvss": {
            "score": 7.4,
            "vectorString": "CVSS:3.1/AV:N/AC:H/PR:N/UI:N/S:U/C:H/I:H/A:N"
          },
          "range": ">=7.24.1 <7.29.1"
        },
        {
          "source": 1240052,
          "name": "undici",
          "dependency": "undici",
          "title": "undici vulnerable to caching and replay of unsafe HTTP method responses",
          "url": "https://github.com/advisories/GHSA-8436-99hf-9mmv",
          "severity": "low",
          "cwe": [
            "CWE-345"
          ],
          "cvss": {
            "score": 3.7,
            "vectorString": "CVSS:3.1/AV:N/AC:H/PR:N/UI:N/S:U/C:N/I:L/A:N"
          },
          "range": ">=7.0.0 <7.29.1"
        },
        {
          "source": 1240055,
          "name": "undici",
          "dependency": "undici",
          "title": "undici vulnerable to Denial of Service via WebSocketStream unclean close",
          "url": "https://github.com/advisories/GHSA-rx4f-c7p8-82vq",
          "severity": "moderate",
          "cwe": [
            "CWE-248",
            "CWE-754"
          ],
          "cvss": {
            "score": 5.9,
            "vectorString": "CVSS:3.1/AV:N/AC:H/PR:N/UI:N/S:U/C:N/I:N/A:H"
          },
          "range": ">=7.0.0 <7.29.1"
        }
      ],
      "effects": [
        "miniflare"
      ],
      "range": "7.0.0 - 7.29.0",
      "nodes": [
        "node_modules/undici"
      ],
      "fixAvailable": true
    },
    "wrangler": {
      "name": "wrangler",
      "severity": "high",
      "isDirect": true,
      "via": [
        "miniflare"
      ],
      "effects": [
        "@cloudflare/vite-plugin"
      ],
      "range": "<=0.0.0-7ae5dd357 || 4.16.0 - 4.148.0",
      "nodes": [
        "node_modules/wrangler"
      ],
      "fixAvailable": true
    }
  },
  "metadata": {
    "vulnerabilities": {
      "info": 0,
      "low": 0,
      "moderate": 2,
      "high": 9,
      "critical": 0,
      "total": 11
    },
    "dependencies": {
      "prod": 377,
      "dev": 269,
      "optional": 167,
      "peer": 0,
      "peerOptional": 0,
      "total": 804
    }
  }
}
```

## Hints recorded but not acted on

| Hint | Value |
| --- | --- |
| team_size | solo |
| deployment_target | cloudflare-pages |
| ci_provider | github-actions |
| ci_default_flow | auto-deploy-on-merge |
| bootstrapper_confidence | first-class |
| path_taken | standard |
| quality_override | false |
| self_check_answers | null |
| has_auth | true |
| has_payments | false |
| has_realtime | false |
| has_ai | false |
| has_background_jobs | true |

## Next steps

A future skill will set up agent context (CLAUDE.md, AGENTS.md). The project is scaffolded and dependency-audited; runtime readiness remains unverified because npm blocked installation scripts.

- Review AGENTS.md.scaffold alongside the existing AGENTS.md.
- Review the HIGH dependency findings before deployment.
- Review the blocked npm installation scripts before enabling them.
- Initialize your own Git history with git init when ready.
- Configure Supabase credentials and deployment separately. Background scheduling and CI configuration hints were recorded but not implemented by this bootstrap run.
