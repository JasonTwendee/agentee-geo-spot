# Phase Plan — Infra Cost Hotfix

Spec: `docs/codexminimal/idsd/2026-11-30-infra-cost-hotfix-intent.md`

## Phase 1 — Abort nhanh + khóa search (aiClients)

- `withRetry`: quota/auth → throw ngay, 0 retry.
- OpenAI collect: bỏ `web_search_preview`.
- Claude collect: maxTokens 3000→2000, continuations theo budget.
- Claude JSON fallback: maxTokens 7000→4000.
- Verify: lint + test + đọc code.

## Phase 2 — Cap + cache (auditLevels, aiCache)

- Low `max_platforms` 3→2; cập nhật `auditLevels.test.ts`.
- `MAX_ENTRIES` 500→2000.
- Verify: test suite.

## Phase 3 — Quan sát chi phí (server.ts, store.ts)

- `cost_estimate` ở create/run; `spend` ở list; platform-fail surfacing ở pipeline.
- Verify: lint + test + build.

## Phase 4 — Verify + docs

- `npm run verify`, cập nhật tracker + current-work.json.
