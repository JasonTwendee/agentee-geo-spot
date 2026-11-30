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

Total: **58 tests** across 12 files, using Node's built-in test runner via `tsx`.

## Commands

```bash
npm test
# equivalent:
npx tsx --test src/lib/scoring.test.ts src/lib/pdfPagination.test.ts src/lib/auditLevels.test.ts src/lib/reportDepth.test.ts src/lib/retrySelection.test.ts src/lib/siteIdentity.test.ts src/lib/businessType.test.ts src/lib/brands.test.ts src/lib/iab.test.ts server/urlSecurity.test.ts server/aiHelpers.test.ts server/citationResolver.test.ts
```

## E2E Tests

| Feature | Test | Notes |
|---|---|---|
| - | - | No `test/e2e/` suite exists. Manual verification artifacts live in `.aistudio/artifacts/brain/<app-id>/.tempmediaStorage/` (screenshots only). |

## Gaps

- No automated tests for `server/store.ts` pipelines, `server/crawler.ts` checks, `server/aiClients.ts` provider fallbacks, or React components.
- No e2e suite; manual Docker smoke tests covered: health, UI, basic auth, crawl, DeepSeek+Claude dual-platform full pipeline (10/10 success), scoring, synthesis, QA, restart persistence, subpath build (`/geospot/`), and deployment on GCP `agentee-geo-spot` with Tailscale Funnel.
- `npm test` requires dependencies installed.
