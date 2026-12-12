# 05 — AI, Cost & Reliability

- **Mục tiêu:** giữ chi phí trong ngưỡng, không để provider outage làm treo audit, và làm cho số liệu đủ tin cậy để bán.
- **Liên quan:** P0-05, P0-07, P1-12, P1-13; phase 2, 7.
- **Nguồn số liệu:** `README.md`, `DEMO_PACKET.md`, `docs/ai/stack-profile.md`, code `server/aiClients.ts`.

---

## 1. Provider matrix

| Provider | Model chính | Fallback | Web search | Dùng cho | Ghi chú |
|---|---|---|---|---|---|
| Gemini | `gemini-3.1-flash-lite` | `gemini-3.1-flash-lite-preview` | Google Search grounding | Collection, classification, synthesis, blueprint | Search cần quota/billing; `GEMINI_SEARCH_READY` |
| OpenAI | `gpt-4.1-mini` | `gpt-4o-mini` | `web_search` | Collection chính | Citation tốt; ~$0.14/10 call |
| Anthropic | auto-discover Haiku/Sonnet | danh sách candidate | `web_search` | Collection + JSON fallback | Prompt caching; 10/10 Low đã verify |
| DeepSeek | `deepseek-flash` / `deepseek-chat` / OpenRouter `:online` | 3 lớp fallback | tùy path | Collection tiết kiệm; text | Direct key từng 402; OpenRouter ổn |
| DataForSEO | Google Maps live | - | - | Local business profile | $0.002/call; cache 7 ngày |

### 1.1. Điểm mạnh hiện tại

- Fallback provider + model.
- Pacing theo platform (Gemini 1.1s, còn lại 250ms).
- Retry có phân loại lỗi; không retry auth/quota.
- Cache 24h; selective retry High.
- Prompt caching Anthropic; continuation `pause_turn`/`max_tokens`.

### 1.2. Điểm yếu

- Không timeout/circuit breaker.
- Pacing per-process, không distributed.
- Không coalesce request trùng.
- Không quota/usage ledger.
- Không lưu model/prompt version.
- Model name hardcode.
- Không health check provider.

---

## 2. Cost model

### 2.1. Cost hiện tại theo mode

| Mode | Câu hỏi | Repeat | AI | Responses | Cost ước tính |
|---|---:|---:|---:|---:|---:|
| Low | 10 | 1 | 2 mặc định / 3 tối đa | 20–30 | **$0.22–0.33** |
| Medium | 25 | 1 | 3 | 75 | **$0.80–1.05** |
| High | 50 | 1 + retry 10×2 | 3 | tối đa 210 | **$2.24–2.99** |

### 2.2. Công thức

```text
cost_audit =
  Σ_provider (
    tokens_in  / 1e6 * price_in
  + tokens_out / 1e6 * price_out
  + search_calls * search_price
  )
+ dataforseo_calls * 0.002
+ infrastructure_share
```

- Lưu `price_in`, `price_out`, `search_price` theo model trong `model_registry` để tính lại khi giá đổi.
- Không dùng token ước lượng; lấy usage thật từ provider.
- Nếu provider không trả usage, đánh dấu `estimated=true`.

### 2.3. Ví dụ scale

| Audit/tháng | Low | Medium | High | AI cost/tháng |
|---:|---:|---:|---:|---:|
| 50 | 20 | 20 | 10 | ~$43–55 |
| 200 | 80 | 80 | 40 | ~$172–220 |
| 1.000 | 400 | 400 | 200 | ~$860–1.100 |
| 5.000 | 2.000 | 2.000 | 1.000 | ~$4.300–5.500 |

> Chưa gồm infra, OpenCode Go $10/tháng, DataForSEO. Cần pricing bán ra ≥ 3–5× cost AI.

---

## 3. Quota & budget controls

### 3.1. Mô hình

```text
org_quotas:
  plan: trial|starter|growth|agency|enterprise
  monthly_audits: 10|50|200|1000|unlimited
  monthly_cost_usd: 20|100|400|2000|unlimited
  concurrent_audits: 1|2|4|8|custom
  max_level: low|medium|high
  max_platforms: 2|3|3|4
```

### 3.2. Luồng kiểm tra

```text
POST /api/audits
  → check plan + concurrent + monthly_audits
  → estimate cost theo level/platforms
  → nếu vượt monthly_cost_usd: 402 + upgrade hint
  → tạo audit + reserve quota

POST /run
  → check quota còn lại
  → reserve estimated cost
  → nếu provider fail: release phần chưa dùng
  → ghi usage_ledger khi xong
```

### 3.3. Hard stop

- 80% quota → email/in-app warning.
- 100% → chặn audit mới; admin có thể override.
- Global budget → chặn toàn hệ thống nếu vượt (tránh bill shock).
- Cost anomaly alert: cost/ngày > 2× trung bình 7 ngày.

### 3.4. Per-provider budget

- Mỗi provider có `monthly_budget_usd`; vượt → tắt provider đó, fallback provider khác.
- Provider key cá nhân (nếu có) ưu tiên; key global là fallback.

---

## 4. Reliability patterns

### 4.1. Timeout

| Call | Timeout | Retry |
|---|---:|---|
| OpenAI/Anthropic/DeepSeek collect | 60s | 2 |
| Gemini collect | 60s | 2 |
| Classify JSON | 45s | 2 |
| Synthesize | 60s | 1 |
| DataForSEO | 25s | 1 |
| Citation HEAD/GET | 4–5s | 0 |
| Keycloak Admin | 10s | 1 |
| Crawl page | 9s | 0 |
| Job tổng | theo type | - |

### 4.2. Circuit breaker

```text
provider_state:
  closed   → gọi bình thường
  open     → fail fast 5 phút khi error_rate > 30% && requests >= 10
  half_open→ thử 3 request; nếu ok → closed
```

- Không tính lỗi 4xx do input user.
- Alert khi open.
- Fallback provider nếu có.

### 4.3. Distributed rate limit

- Redis token bucket theo provider:
  ```text
  key: rl:{provider}:{minute}
  limit: RPM cấu hình
  ttl: 60s
  ```
- Worker phải acquire trước khi gọi.
- Gemini pacing 1.1s có thể giữ local + Redis.

### 4.4. Coalescing

- `SETNX cache_lock:{hash}` trước khi gọi.
- Nếu lock tồn tại: chờ cache tối đa 90s; nếu không có, gọi (tránh deadlock).
- Không coalesce classification nếu raw response khác.

### 4.5. Health check

- Mỗi provider có `healthCheck()` nhẹ (models list hoặc 1 token).
- Chạy mỗi 5 phút; cache kết quả.
- Admin dashboard hiển thị.
- Không gọi health check tốn tiền quá thường xuyên.

---

## 5. Model & prompt registry

### 5.1. Model registry

```ts
interface ModelConfig {
  provider: 'gemini' | 'openai' | 'anthropic' | 'deepseek';
  model: string;
  role: 'collect' | 'classify' | 'synthesize' | 'blueprint';
  priceInPerM: number;
  priceOutPerM: number;
  searchPrice: number;
  maxTokens: number;
  enabled: boolean;
}
```

- Lưu trong DB/config, không hardcode.
- `model_version` lưu vào audit snapshot.
- Khi model deprecate: đổi config, không deploy code.
- Fallback chain cấu hình được.

### 5.2. Prompt registry

- `prompt_key`, `version`, `hash`.
- Lưu hash vào response/analysis.
- So sánh report giữa các version.
- Không sửa prompt cũ; tạo version mới.

---

## 6. Measurement methodology

### 6.1. Vấn đề hiện tại

- Mỗi audit sinh câu hỏi mới (cache 7 ngày) → trend không so sánh được.
- High chỉ 1 repeat + 10 câu retry → CI thấp/0 khi n=1.
- Không lưu model version → AI đổi model, điểm đổi, không biết.
- Không benchmark ngành.
- Không đo hallucination/factual.
- Human QA chỉ per-response, không sampling.

### 6.2. Đề xuất

1. **Stable question bank**
   - Mỗi brand có bộ câu hỏi cố định (version).
   - Audit mới dùng cùng bank; thêm câu mới tạo version mới.
   - So sánh trend theo cùng bank version.

2. **Repeats**
   - Ít nhất 2 repeat cho câu quan trọng; 3 cho High.
   - Hiển thị CI và “directional” rõ.

3. **Model/prompt version**
   - Lưu vào audit snapshot/report.
   - Cảnh báo khi so sánh khác version.

4. **Benchmark**
   - Thu thập điểm ngành/khu vực (ẩn danh).
   - Percentile/share of voice.
   - Chỉ hiển thị khi sample đủ lớn.

5. **QA sampling**
   - Chọn ngẫu nhiên 10–20% response; 2 reviewer.
   - Tính agreement; calibration.
   - Gắn nhãn “human-verified”.

6. **Hallucination/factual**
   - So sánh claim của AI với dữ liệu website/Google Business Profile.
   - Đo tỷ lệ sai; hiển thị cảnh báo.
   - Không cần perfect; cần minh bạch.

7. **Report disclosure**
   - Sample size, platforms, model version, date, CI, limitations.
   - Không trình bày con số nhỏ như tuyệt đối.

---

## 7. Dashboard & alert

### 7.1. Metrics

| Metric | Ý nghĩa |
|---|---|
| `ai.calls.total{provider,model,status}` | Số call |
| `ai.tokens{provider,type}` | Token in/out |
| `ai.cost.usd{org,provider}` | Cost |
| `ai.latency_ms{provider}` | p50/p95 |
| `ai.error_rate{provider}` | Tỷ lệ lỗi |
| `ai.cache.hit_rate` | Cache hit |
| `audit.duration{level}` | Thời gian audit |
| `audit.failed{reason}` | Lỗi |
| `quota.used{org}` | Quota |
| `budget.remaining` | Budget |

### 7.2. Alert

- Provider error > 10% trong 5 phút.
- Cost/ngày > ngưỡng.
- Org vượt 80%/100% quota.
- Audit > 20 phút chưa xong.
- Cache hit rate < 30% (bất thường).
- Model deprecation (404) > 0.

---

## 8. Acceptance criteria

- [ ] Mọi call AI có timeout + abort.
- [ ] Circuit breaker hoạt động; provider down không làm treo audit.
- [ ] Rate limit distributed; 2 worker không vượt RPM.
- [ ] Usage ledger ghi cost thật; dashboard theo org.
- [ ] Quota chặn audit vượt; có upgrade path.
- [ ] Audit snapshot lưu model/prompt version.
- [ ] Report hiển thị sample size/CI/limitations.
- [ ] Có benchmark/QA sampling (P1).
- [ ] Cost/audit không tăng > 20% sau thay đổi.

---

## 9. Kết luận

AI là phần **đắt** và **dễ vỡ** nhất. Ưu tiên:

1. Timeout + circuit breaker (P0-07).
2. Usage ledger + quota (P0-05).
3. Distributed rate limit + coalescing (khi có worker).
4. Model/prompt registry + stable question bank (P1-12).
5. Benchmark/QA/hallucination (sau khi có data).

Không thêm provider mới trước khi 1–3 ổn định.
