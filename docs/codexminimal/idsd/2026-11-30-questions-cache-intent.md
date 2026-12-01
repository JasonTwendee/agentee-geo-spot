# Intent — Question Generation Cache (7 ngày)

- **Ngày:** 2026-11-30 · **Topic:** questions-cache · **Stage:** approved → implementing

## Intent contract

`generateQuestionsWithLLM` đang gọi LLM chay mỗi lần tạo audit/crawl lại, dù input
(brand/market/industry + siteContext crawl + localBusiness DataForSEO) y hệt.
Thêm cache 7 ngày (đồng nhịp DataForSEO) cho bước sinh câu hỏi: input giống → trả bộ câu
hỏi đã sinh, đóng lại ID mới. Nút Regenerate tường minh của user luôn bypass.

## Non-goals

- Không đổi prompt sinh câu hỏi, không đổi số lượng/phân bổ nhóm câu hỏi.
- Không migration `data/audits.json`; bucket cache mới tương thích file cache cũ.
- Không cache bước thu thập/phân loại (đã có cache 24h riêng).

## Bounded specification

1. `aiHelpers.ts`: thêm pure `buildQuestionsCacheKey(input)` — hash sha256 của
   `{v:'qcache-v1', websiteUrl, brandName, brandAliases, market, industry,
   competitors, total, siteContext.slice(0,2200), localBusiness{name,rating,reviews_count,category,address}}`.
2. `aiCache.ts`: thêm bucket `questions` + `getQuestions/setQuestions(key, value, ttlMs)`,
   `QUESTIONS_CACHE_TTL_MS = 7 ngày`; `load()` chịu file cũ thiếu bucket; `persist()` prune.
3. `aiClients.ts::generateQuestionsWithLLM(params, opts?: {useCache?: boolean})` (default true):
   hit → trả items với ID mới `q-${Date.now()}-${idx}`, giữ nguyên text/text_vi/category/max_level/approved.
4. `store.ts`: `executeRegenerateQuestions` gọi với `{useCache:false}` (ý định tường minh);
   pipeline tạo audit giữ default (dùng cache).
5. Test: unit cho key builder (deterministic, nhạy với brand/siteContext/total, prefix version);
   smoke `aiCache` questions bucket trên cwd tạm (không chạm `data/` live).

## Addendum 2026-12-01 — mode-scoped cache (yêu cầu: khác mode/model là chạy mới)

- `buildQuestionsCacheKey` thêm field tường minh `level` (trước đây chỉ gián tiếp qua `total`).
- `collectSingleAIResponse` thêm param `auditLevel`, đưa vào response cache key;
  field mới tự xoay namespace nên entries cũ ngừng khớp mà không cần bump version.
  `store.ts` truyền `resolvedLevel` ở cả 2 điểm gọi (base + High retry).
- Không scope classification/blueprint/translation theo mode (key theo nội dung — đúng).
- Khác model đã tách key sẵn (platform + modelTag).
- Tradeoff đã chốt với user: nâng mode trả lại tiền vài câu trùng text (hiếm) để đảm
  bảo khách High luôn nhận câu trả lời thu mới.

## Acceptance criteria

- [ ] Input giống hệt → không gọi LLM, trả đủ N câu, ID mới, approved=true.
- [ ] Đổi brand/siteContext/total → cache miss, gọi LLM như cũ.
- [ ] Regenerate luôn gọi LLM.
- [ ] File `ai-cache.json` cũ (thiếu bucket) load không crash.
- [ ] `npm run lint`, `npm test`, `npm run build` pass.
