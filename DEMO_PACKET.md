# GEOSpot — Demo, chi phí & chiến lược provider

> Cập nhật: **30/11/2026**  
> Live demo: `https://xauusd-bot.tailec308e.ts.net/geospot/` (basic auth — mật khẩu gửi riêng)  
> Demo brand: **Twendee**, **Lisa Nguyen Beauty**

---

## 1. Mô hình sử dụng: Khách hàng → nhiều lần kiểm toán

- Mỗi **khách hàng/brand** (Twendee, Lisa Nguyen Beauty…) có nhiều lần kiểm toán theo thời gian.
- Tab **Tiến trình** theo dõi điểm GEO, delta, Technical Readiness, AI Visibility, khách đã biết tên / chưa biết tên và lịch sử.
- Form gồm **URL + Low / Medium / High + chọn nền tảng AI**; Low mặc định **ChatGPT + DeepSeek** (có thể chọn tối đa 3), Medium/High mặc định **3 nền tảng**.
- Cùng domain tự gom vào cùng brand; tạo lần kiểm toán mới sẽ nối tiếp lịch sử.
- Nếu các lần dùng nền tảng/cấu hình câu hỏi khác nhau, UI hiển thị cảnh báo **không so sánh trực tiếp** theo IAB.

**Hiện trạng production:**

| Brand | Số lần | Điểm gần nhất | Ghi chú |
|---|---:|---:|---|
| Twendee | 11 | **59.5** | 11 lần hoàn tất; mới nhất High 1 nền tảng 59.5, Low 2 nền tảng 64.2, Medium 3 nền tảng 71.3 |
| Lisa Nguyen Beauty | 3 | **59.9** | 2 hoàn tất (Claude 65.6; 3 nền tảng 59.9); 1 Low 3 nền tảng đang chờ |

Twendee: `42.5 → 48.4 → 48.9 → 51.8 → 42.8 → 45.0 → 46.4 → 51.9 → 71.3 → 64.2 → 59.5` (các lần khác mode/nền tảng, chỉ tham khảo).  
Lisa: bản Claude 56.8 được recrawl kỹ thuật → **65.6**; bản 3 nền tảng → **59.9**.

---

## 2. Audit tham chiếu trước tối ưu — Twendee, OpenAI Medium

**Cấu hình cũ:** 25 câu × 2 lượt × 20 trang · ChatGPT `gpt-4.1-mini` + web search · 50/50 lượt thành công. (Config hiện tại đã đổi sang 25×1×3 AI.)

### 2.1. Điểm tổng

| Chỉ số | Kết quả |
|---|---:|
| **Điểm GEO** | **42.8 / 100** |
| Technical Readiness | 81.5 / 100 |
| AI Visibility | 17.0 / 100 (±0.8) |
| Khách đã biết tên | 53.1 (16 câu) |
| Khách chưa biết tên | **0.0** (34 câu) |
| AI nhắc đến | 20.0% |
| AI chủ động gợi ý | 10.0% |
| Top 3 / Top 5 / Top 10 | 14.0% / 14.0% / 14.0% |
| AI dẫn link website | 4.0% |
| AI chọn đối thủ thay thế | **80.0%** |

**Kết luận:** Twendee có nền tảng kỹ thuật tốt nhưng gần như vắng mặt khi khách chưa biết tên; AI chọn đối thủ trong 80% câu trả lời.

### 2.2. IAB 4P

| Lớp | Chỉ số | Giá trị |
|---|---|---:|
| Presence | Tỷ lệ được nhắc | 20.0% |
| Presence | Tỷ lệ trích dẫn website | 4.0% |
| Presence | Thị phần nhắc | 20.0% |
| Prominence | Vị trí trung bình | #1.0 |
| Prominence | Top 3 / Top 5 / Top 10 | 14.0% / 14.0% / 14.0% |
| Portrayal | Sắc thái | 85.0 / 100 (7 tích cực, 1 mixed, 2 trung tính) |
| Portrayal | Tỷ lệ tín hiệu tiêu cực | 10.0% |
| Persuasion | Mức độ gợi ý | 77.5 / 100 |
| Persuasion | Tỷ lệ được gợi ý | 10.0% |
| — | Hallucination / Factual / Post-Citation CTR | Chưa đo |

**Mức đo:** IAB **Exploratory** — 25 câu hỏi < 50, 1 nền tảng; chưa đạt directional/decision-grade.

### 2.3. Điểm mạnh / điểm yếu

**Điểm mạnh:** schema/service page tốt; AI mô tả đúng năng lực custom software, AI, ERP; vị trí #1 khi được nhắc.

**Điểm yếu ưu tiên:**
1. Thiếu schema Organization/WebSite/Author và Service/Offer/Rating.
2. Không có bảng HTML và tên thương hiệu không nhất quán trên 20 trang.
3. Không xuất hiện ở nhóm câu hỏi “khách chưa biết tên” — AI không tự gợi ý.

### 2.4. 3 việc nên làm ngay

| Mã | Nỗ lực | Việc cần làm |
|---|---|---|
| TECH-01 | M | Triển khai schema Organization, Service, AggregateRating |
| CONT-01 | M | Chuẩn hóa nội dung dạng bảng/danh sách có cấu trúc |
| BRAND-01 | S | Chuẩn hóa tên thương hiệu trên toàn website |

### 2.5. Claude Low — xác nhận key mới (10 calls)

**Cấu hình:** 10 câu × 1 lượt × 10 trang · Claude `claude-haiku-5-5` + web search · 10/10 lượt thành công.

| Chỉ số | Kết quả |
|---|---:|
| **Điểm GEO** | **45.0 / 100** |
| Technical Readiness | 73.0 / 100 |
| AI Visibility | 26.3 / 100 (±26.4) |
| Khách đã biết tên | 87.5 (3 câu) |
| Khách chưa biết tên | **0.0** (7 câu) |
| AI nhắc đến | 30.0% |
| AI chủ động gợi ý | 0.0% |
| Top 3 / Top 5 / Top 10 | 10.0% / 10.0% / 30.0% |
| AI dẫn link website | 30.0% |
| AI chọn đối thủ thay thế | **70.0%** |
| Citations | 185 |
| Latency trung bình | 12.3 giây/call |

**IAB 4P (Low, Exploratory):**

| Lớp | Chỉ số | Giá trị |
|---|---|---:|
| Presence | Tỷ lệ được nhắc | 30.0% |
| Presence | Tỷ lệ trích dẫn website | 30.0% |
| Presence | Thị phần nhắc | 30.0% |
| Prominence | Vị trí trung bình | #5.7 |
| Prominence | Top 3 / Top 5 / Top 10 | 10.0% / 10.0% / 30.0% |
| Portrayal | Sắc thái | 0 tích cực, 3 mixed, 0 trung tính |
| Portrayal | Tỷ lệ tín hiệu tiêu cực | **100%** (3/3 lần nhắc có caveat) |
| Persuasion | Tỷ lệ được gợi ý | 0.0% |
| — | Hallucination / Factual / Post-Citation CTR | Chưa đo |

**Nhận định:** Claude trích dẫn website Twendee trong cả 3 lần nhắc, nhưng mô tả Twendee là “cheapest”, “smaller player”, “less track record” — tín hiệu tiêu cực cần xử lý bằng case study và dữ liệu xác thực.

### 2.6. Sửa chất lượng report theo loại hình (Lisa)

**Trước:** D3-2 **0/6** (đòi Organization/Author dù có `BeautySalon/LocalBusiness`), D5-1 **2/4**, D5-2 **0/4** (chỉ tìm LinkedIn/Wikipedia/Clutch/G2), D3-5 **2/4** (so sánh `Lisanguyenbeauty` với `Lisa Nguyen Beauty`). Technical chỉ **68**.

**Sau khi recrawl kỹ thuật + prompt mới:**
- D3-2 **6/6**, D5-1 **4/4**, D5-2 **4/4** (Google Business Profile + Facebook/Instagram/TikTok), D3-5 **4/4**.
- Technical **90/100**; GEO **59.9** (3 nền tảng) / **65.6** (Claude).
- **Google Maps (DataForSEO):** 5.0/5 · **350 reviews** · 13, Jln Mutiara 1/2, Mutiara Rini, 81300 Skudai · +6013-7855086; hiển thị card trong Overview + PDF.
- Không còn khuyến nghị LinkedIn/Wikipedia cho tiệm nail; action plan dùng Google Business Profile, Yelp/Booksy/Fresha, Facebook/Instagram/TikTok.
- Thêm block **“Vì sao khách chưa biết tên thấp”**: 17 câu không nêu tên; AI chỉ nhắc **27/102 câu (26%)**; nhóm yếu Tư vấn mua **10.3**, Danh mục **25.0**, Giải quyết vấn đề **28.9**; đối thủ Mine Nail Artisan/Mani Nail Spa.
- Weaknesses nói trực diện: “AI không chọn bạn vì thiếu menu/giá; đối thủ X được chọn thay thế.”

> Đã recrawl kỹ thuật + re-synthesize, **không chạy lại AI collection** (không tốn credit AI; chỉ text model).

### 2.7. Việt hóa nội dung & UX

- Bỏ chữ **cache** khỏi toast, footer form và phần phương pháp; dùng câu người dùng hiểu:
  “Đang chạy đo AI…”, “Hệ thống ưu tiên dùng lại kết quả trong 24 giờ…”.
- Dịch sang tiếng Việt: thuộc tính AI, ngành, category Google Maps, evidence quote và phần tóm tắt bằng chứng.
- PDF chỉ hiển thị bản dịch; bản gốc được giữ trong JSON/Evidence (không trộn vào PDF).
- Chỉ giữ tiếng Anh cho tên riêng/thương hiệu/đối thủ, URL và thuật ngữ chuyên ngành (Schema, BLUF, review, booking, ERP…).
- Đã Việt hóa Lisa 59.9/65.6 và Twendee 51.9/71.3; PDF Lisa **7–9 trang** tùy số câu hỏi, không còn trang gần trống.

---

## 3. Chi phí & hiệu năng đo thật

### 3.1. OpenAI Medium (Twendee, 50 calls)

| Chỉ số | Kết quả |
|---|---:|
| Collection calls | 50 |
| Thành công | **50 / 50** |
| Input tokens | 408,700 |
| Output tokens | 18,759 |
| Latency trung bình | 5.7 giây/call |
| Citation rate | 72% |
| Tổng citations | 120 |
| Cost ước tính | **~$0.69** |

Ước tính: input `408.7k × $0.40/M` + output `18.8k × $1.60/M` + 50 web search × ~$0.01 ≈ **$0.69**.

### 3.2. OpenRouter DeepSeek online (test 10 calls)

| Chỉ số | Kết quả |
|---|---:|
| Thành công | **10 / 10** (sau khi tắt reasoning) |
| Input / output tokens | 10,317 / 3,039 |
| Latency trung bình | 2.3 giây/call |
| Tổng citations | 50 |
| Cost ước tính | **~$0.08 / 10 calls** → ~$0.35 / 50 calls |
| Ghi chú | Dùng `deepseek/deepseek-v4.1-flash:online`, `reasoning.enabled=false` |

### 3.3. Claude Haiku 5.5 Low (Twendee, 10 calls)

| Chỉ số | Kết quả |
|---|---:|
| Thành công | **10 / 10** |
| Input / output tokens | 1,557 / 13,673 |
| Latency trung bình | 12.3 giây/call |
| Tổng citations | 185 |
| Web search | 1–2 lượt/call (`max_uses: 2`) |
| Cost ước tính | **~$0.11–0.21 / 10 calls** |
| Ghi chú | Key personal `sk-ant-usr-` dùng header `x-api-key` |

Ước tính: token ~$0.007 + 10–20 web search × $0.01. Input token trong telemetry có thể chưa gồm cache/tool-result, nên đây là ước tính thấp.

### 3.4. Cost theo mode sau tối ưu

| Mức | Câu hỏi | Lặp | AI | Responses | GPT | Claude | DeepSeek | **Tổng mặc định** |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Low | 10 | 1 | 2 mặc định / 3 tối đa | 20–30 | $0.14–0.22 | — | $0.08–0.11 | **~$0.22–0.33** |
| Medium | 25 | 1 | 3 | 75 | $0.36 | $0.27–0.52 | $0.19 | **$0.80–1.05** |
| High | 50 | 1 + retry tối đa 10×2 | 3 | tối đa 210 | $1.01 | $0.74–1.44 | $0.53 | **$2.24–2.99** |

High có thể thấp hơn nếu ít hơn 10 câu cần retry. Search fee phụ thuộc số lần AI thực sự tìm web; Low/Medium dùng Claude `max_uses: 1`, High `max_uses: 2`.

### 3.5. Cách đọc cost

- Chọn 1 nền tảng: lấy đúng cột provider.
- Chọn 2 nền tảng: cộng 2 cột.
- Chọn 3 nền tảng: lấy cột tổng.
- Chưa gồm hosting/PDF, OpenCode Go ($10/tháng), DataForSEO Maps ($0.002/lần local).
- Sinh câu hỏi, phân loại, tổng hợp, dịch dùng OpenCode Go; không tính thêm vào cost collection.

### 3.6. Audit Medium cũ 150 calls (trước tối ưu, Lisa)

| Chỉ số | Kết quả |
|---|---:|
| Collection calls | 150 |
| Thành công | **150 / 150** |
| GPT tokens in/out | 408,700 / 37,936 |
| Claude tokens in/out | 7,592 / 61,383 |
| DeepSeek tokens in/out | 155,858 / 38,550 |
| Citations | 1,344 (151 link không mở được) |
| Cost ước tính | **~$1.64–2.14**; khả năng cao ~$2.14 nếu Claude dùng 2 search/call |
| DataForSEO Maps | **$0.002** (đã xác nhận balance) |

OpenCode Go dùng cho sinh câu hỏi, phân loại, tổng hợp, dịch: nằm trong gói **$10/tháng**, không tính thêm vào cost collection.

### 3.7. AI cache là gì

- File `data/ai-cache.json`, TTL **24 giờ**, tối đa 500 entry/nhóm.
- `responses`: nguyên văn câu trả lời AI + citations; key gồm platform, model, prompt, website, run.
- `classifications`: kết quả phân loại (nhắc tên, vị trí, Top 3/5/10, thuộc tính, evidence quote, confidence); key gồm brand/aliases/competitors, câu hỏi, raw answer, citation URLs.
- `blueprints`: dàn ý báo cáo (value pitch, sections, KPIs, sample queries).
- **Không cache**: technical crawl D1–D6, điểm số, PDF, DataForSEO Maps (cache riêng 7 ngày), kiểm tra link sống (30 phút).
- Nút **Đo lại AI** gửi `fresh=true` để bỏ qua cache response; classification vẫn có thể tái dùng nếu raw answer giống hệt.

### 3.8. Vì sao Medium từng mất 15–20 phút?

- Config cũ: Medium 25 câu ×2 lần ×3 AI = **150 lượt**.
- Collection ~4–5 phút; phần chậm là phân loại 150 call LLM.
- Code cũ gọi Gemini **cả khi OpenCode đã trả JSON**, gặp 429/retry nên mỗi lượt có thể mất ~60 giây → 30–40 phút.
- Đã sửa: chỉ fallback Gemini khi OpenCode lỗi; config mới Medium chỉ còn **75 lượt**.
- Thời gian kỳ vọng mới: Low ~2–3 phút, Medium ~3–5 phút, High 3 AI ~6–9 phút.

### 3.9. So sánh nhanh Low / Medium / High

| Mode | Câu hỏi | Lặp | AI tối đa | Responses | Top đối thủ | Recommendations | Appendix | PDF | Thời gian | Cost |
|---|---:|---:|---:|---:|---:|---:|---|---:|---:|---:|
| **Low** | 10 | 1 | 2 mặc định / 3 tối đa | 20–30 | Top 3 | 3 | Không | 3–4 trang | ~2–3 phút | **$0.22–0.33** |
| **Medium** | 25 | 1 | 3 | 75 | Top 5 | 10 | Tóm tắt | 7–9 trang | ~3–5 phút | **$0.80–1.05** |
| **High** | 50 | 1 + retry tối đa 10×2 | 3 | tối đa 210 | Top 10 | Tất cả | Đầy đủ | 10–14 trang | ~6–9 phút | **$2.24–2.99** |

- Low: snapshot định hướng, không IAB 4P full, không technical detail, không appendix.
- Medium: đủ IAB/technical/nhóm câu hỏi, Top 5, citation, 10 recommendations.
- High: thêm phân tích nhóm câu hỏi sâu, Top 10, full evidence, action plan đầy đủ.
- Điểm giữa các mode không so sánh tuyệt đối do khác số câu/AI/lần chạy.

### 3.10. Đo thật sau tối ưu (30-11)

| Audit | Config | Responses | Kết quả | Cost ước tính |
|---|---|---:|---|---:|
| Twendee Low | 10 câu ×1 ×2 AI (mặc định) | 20/20 | GEO 64.2, 3 actions, PDF 3 trang | ~$0.22 |
| Twendee High (1 AI test) | 50 câu ×1 + retry 10×2 ×1 AI | 70/70 (50 base + 10 câu ×2 retry) | GEO 59.5, 10 actions, PDF 11 trang | ~$0.97 |

High 3 AI đầy đủ chưa chạy để tiết kiệm cost; task/selection đã được kiểm chứng bằng audit 1 AI. Từ 30-11 selector chỉ retry câu thực sự bất thường, nên High có thể ít hơn 210 response và thấp hơn cost trên.


---

## 4. Chiến lược dùng key tiết kiệm & standard

| Bước | Provider | Lý do |
|---|---|---|
| **Collection / web search** | **OpenAI `gpt-4.1-mini`** | Citation tốt; ~$0.14/10 call, ~$0.36/25 call |
| Collection tiết kiệm | **OpenRouter DeepSeek V4.1 Flash `:online`** | ~$0.08/10 call, ~$0.19/25 call; dùng mặc định trong Low |
| Sinh câu hỏi | OpenCode Go DeepSeek / OpenRouter DeepSeek | Rẻ, JSON ổn định |
| Phân loại câu trả lời | OpenCode Go DeepSeek | Giảm chi phí token classification |
| Tổng hợp Action Plan | OpenCode Go DeepSeek | Đã test, output tiếng Việt tốt |
| Gemini | Text fallback | Search grounding đang 429 |
| Collection + web search (tiết kiệm) | **Claude Haiku 5.5** | 10/10 Low, ~$0.11–0.21/10 calls; key `sk-ant-usr-` dùng `x-api-key` |

**Cache:**
- Cache câu trả lời 24h theo `platform + model + prompt + website + runIndex`.
- Cache phân loại và blueprint.
- Mặc định dùng cache khi chạy lại; nút **Đo lại AI** gửi `fresh=true` để bỏ cache.
- UI/report ghi rõ “dùng cache 24h” trong phần phương pháp.

---

## 5. Trạng thái provider (27/11/2026)

| Provider | Key | Trạng thái | Dùng cho |
|---|---|---|---|
| OpenAI ChatGPT | Có | **OK — web search OK** | Collection mặc định, 50/50 Medium |
| OpenRouter DeepSeek | Có | **OK — online search** | Collection tiết kiệm; text fallback |
| OpenCode Go DeepSeek | Có | **OK — text only** | Question/classification/synthesis |
| Anthropic Claude | Có | **OK — web search, 10/10 Low** | Collection + web search; key personal `sk-ant-usr-` |
| Gemini | Có | **Text OK — Search 429** | Text fallback; `GEMINI_SEARCH_READY=false` |
| DeepSeek direct | Không | **402** | Không dùng |
| DataForSEO | Có | **OK — Google Maps local profile** | $0.002/lần local audit; cache 7 ngày; B2B bỏ qua |

### 5.1. DataForSEO — đã tích hợp Google Maps local profile

- Đã nối API bằng free trial **$1**; gọi **Google Maps SERP live** cho local service.
- Một call trả về: rating, review count, địa chỉ, phone, category, place_id, URL; chi phí **~$0.002/lần**.
- Chỉ gọi cho `local_service` / `healthcare` / `hospitality`; **B2B bỏ qua** để tiết kiệm.
- Cache theo domain + brand + quốc gia trong **7 ngày**.
- Tính đến 27/11: đã test 4 call Maps (~**$0.008**), balance còn ~**$0.969**; mỗi local audit thực tế chỉ 1 call.
- Các API khác (Google Reviews chi tiết, LLM Mentions, SERP AI Mode) **chưa dùng** để giữ chi phí thấp.

---

## 6. Đã verify

- 58/58 unit test pass; lint/build/deploy pass.
- Playwright desktop 1500px + mobile 390px: không pageerror.
- Audit OpenAI Medium 50/50 thành công; audit Claude Low 10/10 thành công, 185 citations, 12.3s/call.
- DataForSEO Google Maps: Lisa **5.0/5 · 350 reviews**; card hiển thị trong Overview + PDF; cost $0.002, cache 7 ngày.
- D1–D6 hiển thị nhãn Việt + thuật ngữ Anh; 10/10 câu hỏi Twendee có bản dịch tiếng Việt (câu hỏi gốc giữ tiếng Anh để đo đúng).
- Brand progress + lịch sử hoạt động; Twendee hiện có 8 lần kiểm toán.
- Cảnh báo so sánh khác nền tảng/cấu hình hiển thị đúng.
- PDF 7–9 trang tùy số câu hỏi, có Tóm tắt 1 trang + 1.1 + 1.2 IAB 4P + 1.3 + phụ lục; Lisa Medium 3 nền tảng hiện 9 trang.
- Cache/prefetch, toast, brand deep link, gzip, PDF progress đều hoạt động.
