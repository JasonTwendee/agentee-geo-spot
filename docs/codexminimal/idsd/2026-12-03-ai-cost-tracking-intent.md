# IDSD Intent Contract — AI Cost Tracking (DRAFT)

**Trạng thái:** MVP đã triển khai (super admin only) — chưa commit
**Ngày:** 03/12/2026
**Mục tiêu:** super admin có một trang theo dõi chi phí AI theo model, provider, khoản trừ, audit/dự án và khoảng thời gian.

## MVP đã có

- Ledger `data/ai-cost-events.json` + bảng giá `config/ai-pricing.json` (fallback `data/ai-pricing.json`), version `2026-12-03-official`.
- Track collection calls + DataForSEO; cache hit không tạo event rác.
- API `GET /api/admin/costs`, `GET /api/admin/costs/export.csv`, `GET /api/admin/costs/pricing`.
- Trang **Chi phí AI** trong user menu, chỉ super admin.
- Backfill script cho audit cũ: `npx tsx scripts/backfill-cost-events.ts`.
- Đã backfill 81 event; đã chạy thử Low audit mới để xác nhận event live.
- Giá đã cập nhật theo nguồn hiện tại (03/12/2026): OpenAI gpt-4.1-mini, Anthropic Haiku/Sonnet 5.5, Gemini 3.1 Flash Lite, DeepSeek V4.1 Flash. Xem `config/ai-pricing.json`.
- Đã reprice 91 event cũ sang bảng giá mới; tổng hiện tại ~$0.33768.
- Chưa model hóa tier >100K token của Haiku 5.5, giá off-peak DeepSeek và phí Google Search grounding; cần bổ sung phase 2.

---

## 1. Intent

Xây dựng **Cost Tracking** cho GEOSpot để trả lời được:

- Tháng này tốn bao nhiêu USD?
- Model nào tốn nhất: ChatGPT, Claude, Gemini, DeepSeek, OpenRouter, OpenCode Go?
- Khoản nào tốn: input token, output token, cache read, cache write, web search, DataForSEO?
- Chi phí thuộc **org/brand/audit** nào? Audit nào đang đốt tiền?
- Có call lỗi/quota nào vẫn tiêu tiền không?
- So sánh chi phí giữa các lần audit, giữa các model, giữa các mode Low/Medium/High.

## 2. Business rules

1. Chỉ **super admin** được xem toàn bộ cost; org admin có thể xem cost của org mình ở phase sau.
2. Mỗi cost event phải gắn được với:
   - `org_id`
   - `audit_id` (nếu có)
   - `brand_name` / website
   - `purpose`: collect / questions / classify / synthesize / identity / blueprint / local_profile
   - `model`, `provider`, `platform`
   - `question_id` / `response_id` nếu là collection.
3. Mỗi event có **line items** riêng: input, output, cache read, cache write, web search, other.
4. `cost_source` phải rõ:
   - `metered`: provider trả về cost thực (OpenRouter/DataForSEO).
   - `estimated`: tính từ bảng giá cấu hình.
   - `unknown`: thiếu usage/giá; không cộng vào tổng, hiển thị riêng.
5. Không làm hỏng audit cũ; audit không có cost event hiển thị "legacy — chưa track".
6. Không gọi thêm AI để tính cost; mọi thứ tính từ usage trả về.
7. Bảng giá có `pricing_version`, `effective_from`, `source`; UI phải hiển thị phiên bản giá.
8. Web search phải được đếm riêng; cache read/write phải tách khỏi input thường.

## 3. Non-goals (MVP)

- Không làm billing/payment cho khách hàng.
- Không tự động lấy hóa đơn từ provider.
- Không làm cost forecast/AI budget alert (phase sau).
- Không yêu cầu mọi provider trả cost thực; provider không trả thì dùng bảng giá ước tính.
- Không refactor toàn bộ pipeline AI.

## 4. Acceptance criteria

- AC1: Mỗi collection call mới tạo 1 cost event với model, token, web search, audit, question.
- AC2: Trang `/app/admin/costs` (hoặc tab Chi phí trong Admin) chỉ super admin truy cập được.
- AC3: Tổng cost = tổng line items; lọc theo ngày/org/audit/model/purpose cho kết quả đúng.
- AC4: Bảng có drilldown từng khoản trừ; click audit mở report tương ứng.
- AC5: Có summary theo model, provider, purpose, audit, ngày.
- AC6: Export CSV.
- AC7: Audit cũ không có event vẫn hiển thị trạng thái "legacy".
- AC8: `npm run lint`, `npm test`, `npm run build` pass.

## 5. Architecture decisions

### ADR-001 — Ledger riêng, không nhét vào audits.json

Lưu `data/ai-cost-events.json` dạng append-only. Audit vẫn là source of truth cho nội dung; ledger là source of truth cho chi phí. Dễ query/aggregate, không làm phình audits.json.

### ADR-002 — Event + line items

Mỗi event là một lần gọi model. Line items tách khoản trừ để UI hiển thị và audit được.

### ADR-003 — Metered trước, estimated sau

Nếu provider trả cost (OpenRouter/DataForSEO) → dùng `metered`.
Nếu không → `estimated` từ `data/ai-pricing.json`.
Nếu thiếu cả hai → `unknown`, không cộng vào tổng chính.

### ADR-004 — Collection trước, text pipeline sau

MVP track collection + DataForSEO vì đây là chi phí lớn và đã có usage.
Phase 2 mới track question generation / classification / synthesis / identity / blueprint.

### ADR-005 — Super admin only

`GET /api/admin/costs` dùng `requireSuperAdmin`. Org admin xem cost org mình là phase sau.

## 6. Bounded specification

### 6.1 Data model

```ts
type CostPurpose =
  | 'collect'
  | 'questions'
  | 'classify'
  | 'synthesize'
  | 'identity'
  | 'blueprint'
  | 'local_profile';

type CostSource = 'metered' | 'estimated' | 'unknown';

interface CostLineItem {
  type: 'input' | 'output' | 'cache_read' | 'cache_write' | 'web_search' | 'other';
  quantity: number;
  unit: 'token' | 'search' | 'call';
  unit_price_usd: number;
  amount_usd: number;
}

interface AiCostEvent {
  id: string;
  timestamp: string;
  org_id: string;
  audit_id?: string;
  brand_name?: string;
  audit_level?: 'low' | 'medium' | 'high';
  provider: 'openai' | 'anthropic' | 'google' | 'deepseek' | 'openrouter' | 'opencode-go' | 'dataforseo';
  platform: 'chatgpt' | 'claude' | 'gemini' | 'deepseek' | 'dataforseo';
  model: string;
  purpose: CostPurpose;
  question_id?: string;
  response_id?: string;
  status: 'success' | 'error';
  usage: {
    input_tokens: number;
    output_tokens: number;
    cache_read_tokens?: number;
    cache_write_tokens?: number;
    web_search_count?: number;
    provider_cost_usd?: number;
  };
  pricing_version: string;
  line_items: CostLineItem[];
  total_cost_usd: number;
  cost_source: CostSource;
  error_message?: string;
}
```

### 6.2 Pricing

`data/ai-pricing.json`:

```json
{
  "version": "2026-12-03",
  "currency": "USD",
  "models": [
    {
      "provider": "anthropic",
      "model_pattern": "claude-haiku-5-5",
      "input_per_1m": 1.0,
      "output_per_1m": 5.0,
      "cache_read_per_1m": 0.1,
      "cache_write_per_1m": 1.25,
      "web_search_per_1k": 10.0,
      "effective_from": "2026-12-01",
      "source": "list-price"
    }
  ]
}
```

- Giá trong file chỉ là mẫu; super admin cập nhật theo hợp đồng thực tế.
- UI hiển thị `pricing_version` và cảnh báo nếu model thiếu giá.

### 6.3 API

`GET /api/admin/costs`

Query:
- `from`, `to` (ISO date)
- `org_id`
- `audit_id`
- `brand`
- `model`
- `provider`
- `purpose`
- `status`
- `group_by=model|provider|purpose|audit|day`

Response:
```ts
{
  totals: { cost_usd, calls, input_tokens, output_tokens, cache_read_tokens, cache_write_tokens, web_search_count, unknown_calls },
  groups: Array<{ key: string; label: string; cost_usd: number; calls: number }>,
  events: AiCostEvent[],
  pricing_version: string,
  generated_at: string
}
```

`GET /api/admin/costs/export.csv` cùng filter, trả CSV.

### 6.4 UI

- Thêm tab/page **Chi phí** trong khu vực Admin, chỉ super admin.
- Bộ lọc: 7/30/90 ngày, org, audit, model, purpose.
- 4 KPI: tổng cost, số call, web search, unknown.
- Biểu đồ cột: cost theo ngày; bảng: theo model, provider, purpose.
- Bảng event: thời gian, org/brand, audit, model, purpose, input/output, cache, search, cost, source.
- Click audit → mở report; click event → expand line items.
- Nút Export CSV.
- Banner cảnh báo nếu có model thiếu giá hoặc event `unknown`.

### 6.5 Instrumentation

MVP:
- `collectSingleAIResponse` nhận thêm `auditId` và `brandName`.
- Sau mỗi collection call, ghi event:
  - OpenAI: `prompt_tokens`, `completion_tokens`, `prompt_tokens_details.cached_tokens`.
  - Anthropic: input/output, cache creation/read, `server_tool_use.web_search_requests`.
  - Gemini: prompt/candidates/cached tokens.
  - DeepSeek/OpenRouter: usage + `cost` nếu có.
- DataForSEO: ghi event `local_profile` với `cost_usd`.

Phase 2:
- Bọc question generation / classification / synthesis / identity / blueprint bằng `AiCallContext` và ghi event purpose tương ứng.

### 6.6 Backfill

- Script `scripts/backfill-cost-events.ts` đọc `data/audits.json`, tạo event `estimated` cho collection responses có `tokens_in/out`.
- Không backfill text pipeline.
- Event backfill gắn `cost_source: 'estimated'`, `id: backfill-*`, `pricing_version: 'backfill-2026-12-03'`.

## 7. Task breakdown

| ID | Task | Files | Estimate |
|---|---|---|---|
| C-01 | Cost types + pricing config + calculator | `src/types/cost.ts`, `src/lib/cost.ts`, `data/ai-pricing.json` | 1–1.5d |
| C-02 | Cost ledger store | `server/costStore.ts`, `server/costStore.test.ts` | 1d |
| C-03 | Collection usage capture + event | `server/aiClients.ts`, `server/store.ts`, tests | 1.5–2d |
| C-04 | DataForSEO event | `server/dataForSeo.ts`, tests | 0.5d |
| C-05 | Admin API + filters/aggregation | `server.ts`, `server/costApi.ts`, tests | 1.5d |
| C-06 | Cost page UI | `src/components/CostsTab.tsx`, `App.tsx`, `AdminModal.tsx` | 2–3d |
| C-07 | CSV export | API/UI | 0.5d |
| C-08 | Backfill script | `scripts/backfill-cost-events.ts` | 1d |
| C-09 | Tests: auth, aggregation, calculator, UI | test files | 1–2d |
| C-10 | Docs/index update | `docs/ai/*`, README | 0.5d |
| C-11 | Phase 2: text pipeline instrumentation | `server/aiClients.ts`, context helper | 2–3d |

## 8. Test contract

- Cost calculator: token/search line items, rounding, unknown model.
- Ledger: append/read/filter/aggregate; no duplicate id.
- Collection event: OpenAI/Anthropic/Gemini/DeepSeek usage mapping.
- DataForSEO event: cost.
- API: super admin 200; org admin 403; filters/date.
- UI: totals equal sum events; empty/legacy state; CSV.
- `npm run lint`, `npm test`, `npm run build`.

## 9. Risks

1. **Giá sai** → cost ước tính sai. Phải hiển thị `estimated` + pricing version; super admin cập nhật.
2. **Provider không trả usage đầy đủ** → event `unknown`; không cộng vào tổng chính.
3. **Ledger file lớn** → JSON append-only; phase sau chuyển SQLite/Postgres nếu cần.
4. **Concurrency** → một process; dùng write queue/atomic rename.
5. **Scope creep** → MVP chỉ collection + DataForSEO; text pipeline phase 2.
6. **Audit cũ** → backfill estimated, label rõ.

## 10. Decisions cần duyệt

1. **Phạm vi MVP:** collection + DataForSEO (khuyến nghị) hay tất cả AI calls ngay?
2. **Nguồn giá:** bảng giá config do super admin cập nhật (khuyến nghị) hay chỉ dùng provider-reported?
3. **Vị trí UI:** tab Chi phí trong Admin (nhanh) hay trang riêng `/app/admin/costs` (khuyến nghị)?
4. **Quyền xem:** chỉ super admin (khuyến nghị) hay org admin xem org mình?
5. **Backfill:** có backfill ước tính audit cũ (khuyến nghị) hay chỉ track từ bây giờ?

## 11. Next

Sau khi chốt 5 mục trên, tạo phase plan + tracker và bắt đầu C-01 → C-03; C-05/C-06 có thể song song sau khi ledger ổn định.
