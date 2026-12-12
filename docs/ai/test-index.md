# Test Index

## Unit Tests

| Source | Test | Notes |
|---|---|---|
| `src/lib/scoring.ts` | `src/lib/scoring.test.ts` | 6 tests: brand mention/aliases, domain matching, max achievable level, readiness tiers, full score aggregation (branded/unbranded, failed-call exclusion, GEO total), appendix evidence suppression |
| `src/lib/pdfPagination.ts` | `src/lib/pdfPagination.test.ts` | 3 tests: single page, cut moved above keep-block, forced break-before |
| `src/lib/auditLevels.ts` | `src/lib/auditLevels.test.ts` | 7 tests: level mapping, platform caps/defaults, selective-retry config, search budget, response estimates, legacy inference |
| `src/lib/reportDepth.ts` | `src/lib/reportDepth.test.ts` | 3 tests: Low/Medium/High depth matrix, legacy config inference, default |
| `src/lib/retrySelection.ts` | `src/lib/retrySelection.test.ts` | 2 tests: ambiguity ranking/cap, no-retry for uniform high-confidence questions |
| `src/lib/siteIdentity.ts` | `src/lib/siteIdentity.test.ts` | 4 tests: brand from domain, aliases, market detection, title preference |
| `server/urlSecurity.ts` | `server/urlSecurity.test.ts` | 2 tests: blocked IP ranges, localhost/private/scheme rejection |
| `server/aiHelpers.ts` | `server/aiHelpers.test.ts` | 12 tests: Anthropic 404/quota classification, retryDelay parsing, model preference, unbiased Top-10 prompt, fallback blueprint, fallback analysis, Anthropic citation extraction, pause_turn/max_tokens continuation, multi-turn merge, synthesis sanitization |
| `server/citationResolver.ts` | `server/citationResolver.test.ts` | 4 tests: wrapper detection/tracking cleanup, alive-status matrix, meta-refresh redirect parsing, full resolve/unwrap/sort pipeline |
| `server/orgStore.ts` | `server/orgStore.test.ts` | 3 tests: normalized unique org slugs, case-insensitive member email + cross-org rejection, Keycloak-sub binding + disabled-member rejection |
| `server/tenancy.ts` | `server/tenancy.test.ts` | 2 tests: legacy org fallback, cross-org audit access denial |
| `src/lib/businessType.ts` | `src/lib/businessType.test.ts` | Business type inference/guidance tests |
| `src/lib/brands.ts` | `src/lib/brands.test.ts` | Brand grouping, progress history, momentum tests |
| `src/lib/iab.ts` | `src/lib/iab.test.ts` | IAB 4P metrics and measurement grade tests |
| `src/lib/competitors.ts` | `src/lib/competitors.test.ts` | Competitor normalization/aggregation tests |

Total: **107 tests** across 18 files, using Node's built-in test runner via `tsx`.

## Commands

```bash
npm test
# equivalent:
npx tsx --test src/lib/scoring.test.ts src/lib/brandLeak.test.ts src/lib/cost.test.ts src/lib/pdfPagination.test.ts src/lib/auditLevels.test.ts src/lib/reportDepth.test.ts src/lib/retrySelection.test.ts src/lib/businessType.test.ts src/lib/siteIdentity.test.ts src/lib/brands.test.ts src/lib/iab.test.ts server/urlSecurity.test.ts server/aiHelpers.test.ts server/crawler.test.ts server/citationResolver.test.ts server/orgStore.test.ts server/tenancy.test.ts src/lib/competitors.test.ts
```

## E2E Tests

| Feature | Test | Notes |
|---|---|---|
| Keycloak login + tenancy | manual Playwright | Super admin, org admin and member login against the real realm; `/api/me` roles; Twendee member gets 404 for an Acme audit; Acme admin sees only the Acme audit; super admin switches org and sees the Acme audit. |
| Admin modal | manual Playwright | Header account menu opens the admin modal; org list, member list, create-org/create-user forms render; screenshot `/tmp/opencode/geospot-admin-modal.png`. |
| Production OIDC | manual Playwright | Public Tailscale URL → Keycloak → callback → app; logout clears the Keycloak session; real accounts `hoands@abc.xyz.com` and `agent.twendee@abc.xyz.com` verified. |
| Public landing + `/app` split | manual Playwright (local production build) | Anonymous `/` returns the marketing landing; `/app` 302 to Keycloak; a signed test session gets 200 at `/app`, `/app/audit-*`, `/app/brand-*`; legacy `/audit-*` / `/brand-*` 302 to `/app/...`; desktop/tablet/mobile layouts, report tabs, FAQ and anchor navigation checked. |

## Gaps

- No automated tests for `server/store.ts` pipelines, `server/crawler.ts` checks, `server/aiClients.ts` provider fallbacks, or React components.
- No automated `test/e2e/` suite yet; manual Playwright/Docker smoke tests covered health, UI, Keycloak OIDC login/logout, org isolation/IDOR, admin user creation, crawl, DeepSeek+Claude dual-platform full pipeline (10/10 success), scoring, synthesis, QA, restart persistence, and deployment on GCP `agentee-geo-spot` with Tailscale Funnel.
- `npm test` requires dependencies installed.
