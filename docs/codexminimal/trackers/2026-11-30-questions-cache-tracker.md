# Tracker — Question Generation Cache

Plan: `docs/codexminimal/plans/2026-11-30-questions-cache-phase-plan.md`
Intent: `docs/codexminimal/idsd/2026-11-30-questions-cache-intent.md`

| Phase | Status | Changed Files | Verification | Failures/Fixes | Next Phase |
|---|---|---|---|---|---|
| 1 Key builder | PASS | server/aiHelpers.ts, server/aiHelpers.test.ts | 15/15 aiHelpers tests | trailing-noise test fixed (context must exceed 2200 chars) | Phase 2 |
| 2 Cache bucket | PASS | server/aiCache.ts | smoke on temp cwd: legacy-load null, hit 1/1, empty ignored, expired pruned, TTL 7d | file differs from stale read (orgId tenancy) → re-read before editing | Phase 3 |
| 3 Hook pipeline | PASS | server/aiClients.ts, server/store.ts | lint pass, 65/65 tests; hit-smoke: cached served, IDs fresh, bypass hits LLM | one bad edit swallowed a fn header → restored + verified via grep | Phase 4 |
| 4 Verify+docs | PASS | tracker, current-work | lint pass, 65/65 tests, build exit=0 | — | done |
| 5 Mode-scoped cache (2026-12-01) | PASS | aiHelpers+test, aiClients, store | lint+test+build pass; smoke: same-mode hit OK, High miss → LLM | file lệch bản đọc cũ (v:5/orgId) → re-read trước khi sửa; 1 edit hỏng cấu trúc key → viết lại sạch | done |
