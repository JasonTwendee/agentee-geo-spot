# Phase Plan — Question Generation Cache

Spec: `docs/codexminimal/idsd/2026-11-30-questions-cache-intent.md`

## Phase 1 — Key builder + test (aiHelpers)

- Thêm `QuestionsCacheInput` + `buildQuestionsCacheKey()` (sha256, prefix `qcache-v1`).
- Unit test trong `server/aiHelpers.test.ts`: deterministic, nhạy input, version prefix.
- Verify: `npm test`.

## Phase 2 — Cache bucket (aiCache)

- Thêm bucket `questions`, `QUESTIONS_CACHE_TTL_MS` (7 ngày), get/set, load/persist tương thích.
- Smoke trên cwd tạm: hit, miss, expiry, file cũ thiếu bucket.
- Verify: smoke + `npm run lint`.

## Phase 3 — Hook pipeline (aiClients, store)

- `generateQuestionsWithLLM` check cache đầu hàm, đóng ID mới khi hit.
- Regenerate bypass (`useCache:false`).
- Verify: lint + test + build.

## Phase 4 — Verify + docs

- `npm run verify`, cập nhật tracker + current-work.json.
