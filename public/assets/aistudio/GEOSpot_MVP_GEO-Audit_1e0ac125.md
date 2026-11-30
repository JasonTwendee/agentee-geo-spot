# Agentee GEOSpot – Đặc tả MVP "GEO Audit"

> **Phiên bản:** 0.1 (bản nháp để thảo luận)
> **Phạm vi:** Giai đoạn MVP – kiểm chứng tính khả thi của giải pháp
> **Số AI sử dụng:** 3 (ChatGPT, Gemini, Claude). Perplexity để giai đoạn sau.
> **Ghi chú:** Các con số về điểm, ngưỡng, thời gian là **đề xuất ban đầu**, lấy từ báo cáo mẫu `Twendee_GEO-Audit.pdf` và cần được hiệu chỉnh sau khi chạy thử.

---

## 1. Mục tiêu của MVP

### 1.1. Sản phẩm MVP làm gì

Nhận vào **một website**, trả ra **một báo cáo GEO Audit (PDF)** gồm:

1. Điểm **GEO Technical Readiness**: website có sẵn sàng để AI đọc, hiểu và trích dẫn không.
2. Điểm **GEO Visibility**: khi người dùng hỏi AI, thương hiệu có được nhắc, được khuyên dùng, được trích nguồn không.
3. **So sánh đối thủ**: đối thủ nào được AI nhắc và khuyên dùng nhiều hơn.
4. **Action plan** xếp theo mức ưu tiên.
5. **Bằng chứng**: nguyên văn câu trả lời của AI và nguồn AI trích dẫn cho mỗi kết luận.

### 1.2. MVP cần trả lời những câu hỏi nào

MVP không nhằm "ra mắt sản phẩm hoàn chỉnh", mà để kiểm tra xem hướng đi có ổn không:

| # | Câu hỏi kiểm chứng | Cách kiểm tra |
|---|---|---|
| Q1 | Gọi API (có web search) của 3 AI có đủ ổn định và đủ dữ liệu (câu trả lời + nguồn trích dẫn) để làm audit không? | Chạy thử trên 3–5 website thật, kiểm tra tỷ lệ gọi thành công và tỷ lệ có citation |
| Q2 | LLM phân loại câu trả lời có khớp với người chấm không? | Người chấm lại mẫu ngẫu nhiên, tính tỷ lệ khớp |
| Q3 | Điểm có ổn định giữa các lần chạy không? | Chạy lặp, so sánh điểm và khoảng dao động |
| Q4 | Chi phí và thời gian cho một báo cáo là bao nhiêu? | Ghi log token, số lượt gọi và thời gian mỗi lần chạy |
| Q5 | Báo cáo có đủ hữu ích để tư vấn không? | Đội nội bộ / vài khách thử nghiệm đọc và cho ý kiến |
| Q6 | Điểm có phản ánh đúng thực tế không (vd: website tốt hơn thì điểm cao hơn)? | So sánh điểm giữa các website đã biết trước mức độ tốt/xấu |

---

## 2. Phạm vi

### 2.1. Trong phạm vi MVP

- Nhập website (1 website mỗi lần chạy), tên thương hiệu, danh sách đối thủ (nhập tay hoặc để hệ thống gợi ý).
- Crawl website và chấm điểm kỹ thuật theo luật cố định (rule-based).
- Sinh bộ **~50 câu hỏi**, người duyệt trước khi chạy.
- Gửi câu hỏi tới **3 AI** (ChatGPT, Gemini, Claude) có bật web search, lặp **2–3 lần** mỗi câu.
- Phân loại từng câu trả lời bằng LLM → dữ liệu có cấu trúc.
- Tính điểm bằng code, tổng hợp nhận định và action plan bằng LLM.
- Xuất **PDF** có biểu đồ, bảng đối thủ, action plan.
- Giao diện tối giản (form nhập + trang trạng thái + tải PDF). Có thể chạy bằng CLI/script ở bước đầu.

### 2.2. Ngoài phạm vi MVP (làm sau)

- Perplexity (nền tảng thứ 4).
- Theo dõi định kỳ, so sánh trước/sau, cảnh báo khi điểm giảm.
- Quản lý nhiều khách hàng / workspace cho agency, báo cáo mang thương hiệu agency.
- Dashboard tương tác đầy đủ, phân quyền, thanh toán.
- Đa ngôn ngữ nâng cao (MVP chọn 1 ngôn ngữ cho mỗi lần chạy).

---

## 3. Luồng tổng thể

```
[1] Nhập website + thương hiệu + đối thủ + thị trường/ngôn ngữ
        │
        ├──────────────► [2] Crawl & Technical Audit (rule-based)
        │                        │
        ▼                        │
[3] Sinh bộ câu hỏi (LLM) ──► Người duyệt/sửa
        │                        │
        ▼                        │
[4] Gửi câu hỏi tới 3 AI (web search, lặp 2–3 lần)
        │   lưu: nguyên văn trả lời, citations, thời điểm, model
        ▼                        │
[5] Phân loại từng câu trả lời (LLM → JSON schema cố định)
        │                        │
        ▼                        ▼
[6] Tính điểm bằng code (Visibility + Technical + Tổng)
        │
        ▼
[7] Tổng hợp bằng LLM: nhận định + Action plan (dựa trên số liệu đã tính sẵn)
        │
        ▼
[8] Xuất báo cáo PDF (biểu đồ, bảng đối thủ, bằng chứng, action plan)
```

---

## 4. Chi tiết từng module

### Module 1 – Đầu vào & cấu hình

**Input**

| Trường | Bắt buộc | Mô tả |
|---|---|---|
| `website_url` | Có | Trang chủ của website cần audit |
| `brand_name` | Có | Tên thương hiệu chính |
| `brand_aliases` | Không | Tên viết tắt / tên khác / tên tiếng Việt – dùng để so khớp khi phân tích |
| `competitors` | Không | Danh sách đối thủ đã biết; nếu trống thì hệ thống tự phát hiện từ câu trả lời của AI |
| `market` | Có | Thị trường và ngôn ngữ của người hỏi (vd: Việt Nam – tiếng Việt) |
| `industry` / `services` | Không | Mô tả ngắn ngành và dịch vụ, giúp sinh câu hỏi đúng |
| `repeat_count` | Không | Số lần lặp mỗi câu (mặc định 3) |

**Output:** một `audit_run` có ID, trạng thái, và cấu hình được lưu lại để chạy lại.

---

### Module 2 – Crawl & GEO Technical Readiness

Đa số tiêu chí là **luật cố định**, không cần LLM. Chỉ vài tiêu chí chất lượng nội dung mới cần LLM (đánh dấu 🤖).

#### 2.1. Thu thập dữ liệu

1. Đọc `robots.txt` (có chặn bot AI không?) và `sitemap.xml`.
2. Crawl các trang trong sitemap, giới hạn số trang (đề xuất MVP: tối đa 200 trang).
3. Với mỗi trang, tải theo 2 cách:
   - **HTTP thuần** với user-agent của bot AI (`ChatGPT-User`, `OAI-SearchBot`, `Claude-User`, `Claude-SearchBot`…) – không chạy JavaScript, giống cách bot AI thường lấy nội dung.
   - **Trình duyệt headless** (Playwright) cho một mẫu khoảng 10 trang quan trọng – để so sánh nội dung bot thấy với nội dung người dùng thấy.
4. Trích xuất: heading, đoạn văn, danh sách, bảng, JSON-LD / schema, link nội bộ, ngày cập nhật, link PDF.

#### 2.2. Các nhóm tiêu chí và trọng số (lấy theo báo cáo mẫu, có thể chỉnh)

| Mã | Nhóm | Điểm tối đa | Ví dụ tiêu chí kiểm tra |
|---|---|---|---|
| D1 | Technical AI Readiness | 20 | Bot AI truy cập được không; nội dung có nằm trong HTML ban đầu không (không phụ thuộc JavaScript); có robots.txt/sitemap; có schema cơ bản; link PDF có bản HTML thay thế không |
| D2 | Content Architecture for RAG | 25 | Có mục FAQ; heading dạng câu hỏi; đoạn mở đầu trả lời thẳng (BLUF); độ dài khối nội dung (200–400 từ); có bảng HTML, danh sách; đoạn văn tự đứng độc lập; viết tắt được giải thích |
| D3 | CITABLE Score | 25 | Liên kết nội bộ (trang mồ côi, liên kết hai chiều); schema có Organization/WebSite/Author/Publisher; có thông tin đánh giá, giá ở dạng structured data; trang "About" rõ ràng; thương hiệu nêu rõ trong nội dung |
| D4 | Data Density & Information Gain | 15 | Số liệu / 500 từ; trích dẫn nguồn; trích lời chuyên gia; dữ liệu độc quyền; số liệu có nêu cơ sở |
| D5 | Entity & Brand Signals | 10 | `Organization` schema; `sameAs`; LinkedIn; Wikipedia/Wikidata; nền tảng đánh giá; business listing; mô tả thương hiệu nhất quán |
| D6 | Content Freshness | 5 | Ngày cập nhật hiển thị; `dateModified` trong schema; năm gần nhất trong nội dung |

**Điểm kỹ thuật = tổng điểm đạt / 100.**

Mức độ sẵn sàng (đề xuất, theo báo cáo mẫu): <20% Kritisch · 20–40% Đầu tiên · 40–60% Đang xây dựng · 60–80% Vững · ≥80% Gần như sẵn sàng.

#### 2.3. Đầu ra module

- Bảng kết quả từng tiêu chí (đạt / không đạt / một phần / không đánh giá được), kèm bằng chứng (URL, đoạn trích).
- Điểm từng nhóm D1–D6 và điểm tổng kỹ thuật.
- Danh sách phát hiện làm đầu vào cho action plan (vd: "Thiếu Organization schema", "19 PDF không có bản HTML").

---

### Module 3 – Sinh bộ câu hỏi

**Mục tiêu:** tạo ~50 câu hỏi mô phỏng cách khách hàng thật hỏi AI.

#### 3.1. Phân nhóm (đề xuất)

| Nhóm | Mô tả | Có tên thương hiệu trong câu hỏi? | Số câu gợi ý |
|---|---|---|---|
| Thương hiệu | Hỏi trực tiếp về thương hiệu ("X làm gì?", "X có tốt không?") | **Có** | ~5 |
| So sánh | So sánh X với đối thủ hoặc loại hình khác | **Có** | ~10 |
| Danh mục | "Có những đơn vị nào làm [dịch vụ] ở [khu vực]?" | **Không** | ~15 |
| Tư vấn mua | "Nên chọn đơn vị nào cho [nhu cầu]?" | **Không** | ~12 |
| Giải quyết vấn đề | Mô tả vấn đề của khách, hỏi ai có thể giúp | **Không** | ~8 |

> **Lưu ý quan trọng:** Câu hỏi có sẵn tên thương hiệu gần như luôn cho điểm cao (AI buộc phải nhắc tên). Trong báo cáo mẫu, nhóm Thương hiệu và So sánh đạt 90–93 điểm, trong khi các nhóm không nêu tên đều 0 điểm. Vì vậy **báo cáo phải tách điểm hai loại câu hỏi** (xem Module 6) để điểm tổng không bị thổi phồng.

#### 3.2. Cách sinh

1. Đầu vào cho LLM: nội dung trang chủ, About, Services (từ crawl), `industry`, `market`, đối thủ.
2. LLM sinh câu hỏi theo từng nhóm, đúng ngôn ngữ và đúng thị trường (câu hỏi lệch thị trường sẽ cho kết quả vô nghĩa).
3. **Người duyệt** xem, sửa, xóa, thêm trước khi chạy (bước kiểm soát chất lượng bắt buộc trong MVP).
4. Lưu bộ câu hỏi vào `audit_run` để tái sử dụng khi chạy lại.

---

### Module 4 – Thu thập câu trả lời từ 3 AI

#### 4.1. Nền tảng

| Nền tảng | Cách gọi | Ghi chú |
|---|---|---|
| ChatGPT (OpenAI) | API có công cụ web search | Kiểm tra tài liệu hiện hành để dùng đúng API và tên công cụ |
| Gemini (Google) | API có Grounding with Google Search | Lấy được nguồn trích dẫn từ metadata grounding |
| Claude (Anthropic) | API có công cụ web search | Citations nằm trong các khối nội dung trả về |

> Tên model, tên công cụ và định dạng dữ liệu trả về thay đổi theo thời gian. Cần đọc tài liệu chính thức của từng nhà cung cấp khi bắt đầu code, và đặt cấu hình model trong file config, không hard-code.

#### 4.2. Quy mô

```
Số lượt gọi = số câu hỏi × số AI × số lần lặp
            = 50 × 3 × 3 = 450 lượt (hoặc 50 × 3 × 2 = 300 lượt)
```

Cộng thêm số lượt phân tích (Module 5), thường bằng số lượt thu thập.

#### 4.3. Nguyên tắc thực hiện

- Gửi **câu hỏi nguyên văn** như người dùng thật, **không** gợi ý tên thương hiệu trong prompt hệ thống (tránh làm lệch kết quả).
- Chạy song song có giới hạn đồng thời (rate limit), có **retry với backoff**, ghi lại lỗi.
- Mỗi lần gọi lưu đủ: `question_id`, `platform`, `model`, `run_index`, `timestamp`, `raw_response`, `citations[]` (URL + tiêu đề), `token_usage`, `latency`, `status`.
- Lượt thất bại **không** tính là "vắng mặt"; đánh dấu "thiếu" và loại khỏi mẫu số (như báo cáo mẫu: 195/200 câu được đánh giá, 5 câu thiếu không bị tính là không hiển thị).
- Dùng API chính thức. **Không** scrape giao diện chat (rủi ro vi phạm điều khoản và dễ hỏng).
- Ghi rõ trong báo cáo: kết quả API có thể khác chút so với giao diện chat người dùng thấy.

---

### Module 5 – Phân tích & phân loại câu trả lời

Mỗi câu trả lời được đưa cho một LLM (kèm tên thương hiệu, alias, danh sách đối thủ) để trả về JSON theo schema cố định.

#### 5.1. Schema đề xuất

```json
{
  "brand_mentioned": true,
  "brand_position": 2,
  "visibility_level": "recommended",
  "is_top3": true,
  "brand_url_cited": false,
  "cited_sources": [
    {"url": "https://...", "domain": "...", "is_brand_domain": false}
  ],
  "providers_listed": [
    {"name": "Accenture", "position": 1, "recommended": true},
    {"name": "Twendee", "position": 2, "recommended": true}
  ],
  "answer_type": "recommendation",
  "brand_attributes": {
    "positive": ["giá hợp lý", "linh hoạt"],
    "negative": ["chưa rõ kinh nghiệm AI"]
  },
  "evidence_quote": "đoạn trích ngắn từ câu trả lời để làm bằng chứng",
  "confidence": 0.9
}
```

#### 5.2. Năm điểm lead yêu cầu và cách xác định

| # | Câu hỏi | Trường tương ứng | Cách xác định |
|---|---|---|---|
| 1 | Thương hiệu có xuất hiện không? | `brand_mentioned` | So khớp tên + alias bằng code, LLM xác nhận |
| 2 | Có được đề xuất trực tiếp không? | `visibility_level = recommended` | LLM phân loại theo định nghĩa ở mục 5.3 |
| 3 | Có nằm trong Top 3 không? | `is_top3`, `brand_position` | Dựa vào danh sách nhà cung cấp theo thứ tự trong câu trả lời |
| 4 | Website có được trích dẫn làm nguồn không? | `brand_url_cited` | So khớp domain trong citations với domain thương hiệu (bằng code) |
| 5 | Đối thủ nào xuất hiện/được đề xuất nhiều hơn? | `providers_listed` | Tổng hợp trên toàn bộ câu trả lời |

#### 5.3. Các mức hiển thị (theo báo cáo mẫu)

| Mức | Điểm | Định nghĩa |
|---|---|---|
| Khuyên dùng (Recommended) | 100 | AI chủ động đề xuất thương hiệu cho nhu cầu của người hỏi |
| Được đánh giá (Evaluated) | 80 | AI phân tích thương hiệu một cách có nội dung (ưu/nhược) nhưng không khuyên rõ |
| Được định vị (Positioned) | 65 | AI mô tả vị thế/phân khúc của thương hiệu trong thị trường |
| Có link (Linked) | 50 | Nhắc tên kèm link đến website thương hiệu |
| Chỉ nhắc tên (Mentioned) | 35 | Chỉ xuất hiện tên |
| Chỉ là nguồn (Source only) | 15 | Website được trích làm nguồn nhưng tên không xuất hiện trong câu trả lời |
| Vắng mặt (Absent) | 0 | Không có |

> Các mức và điểm là quy ước của mô hình, cần viết định nghĩa rõ ràng và ví dụ để LLM phân loại nhất quán. Nên thử với một vài câu trả lời mẫu (few-shot) và kiểm tra bằng người.

#### 5.4. Kiểm soát chất lượng phân loại (bắt buộc trong MVP)

- Phần **khớp tên và domain** làm bằng code (xác định, không để LLM đoán).
- LLM chỉ phân loại phần cần hiểu ngữ nghĩa (mức khuyên dùng, ưu/nhược, thứ hạng).
- **Chấm lại thủ công** một mẫu ngẫu nhiên (đề xuất 10–15% số câu trả lời) → tính tỷ lệ khớp giữa LLM và người, theo từng trường.
- Lưu `confidence`; câu trả lời độ tin cậy thấp được đánh dấu để rà soát.

---

### Module 6 – Chấm điểm (bằng code)

**Nguyên tắc:** điểm được **tính bằng code**, không để LLM tự tính, để ổn định và kiểm tra được.

#### 6.1. Điểm hiển thị cho từng câu trả lời

```
answer_score = điểm_mức_đạt_được / điểm_mức_tối_đa_có_thể_đạt_của_câu_hỏi × 100
```

Ví dụ: câu hỏi thông tin thuần túy không cần khuyên dùng thì mức tối đa có thể thấp hơn 100; tránh phạt oan. (Mỗi câu hỏi được gán `max_achievable_level` khi sinh.)

#### 6.2. Điểm hiển thị tổng

```
visibility_score = trung bình(answer_score) trên các câu trả lời hợp lệ
```

Báo cáo cùng lúc:
- Điểm theo **từng AI** (3 giá trị) và theo **từng nhóm câu hỏi**.
- **Điểm tách đôi:** (a) câu hỏi **có** tên thương hiệu; (b) câu hỏi **không** có tên thương hiệu. Điểm (b) là chỉ số phản ánh "AI có tự gợi ý bạn không".
- Các tỷ lệ: **Genannt/Được nhắc** · **Được khuyên dùng** · **Top 3** · **Được trích nguồn** · **Bị thay thế** (có đối thủ nhưng không có thương hiệu).
- **Khoảng dao động** từ các lần lặp (vd: 34 ± 5) để người đọc không hiểu nhầm sai số là sự thay đổi thật.

#### 6.3. Điểm tổng GEO

```
GEO_total = 0.4 × Technical + 0.6 × Visibility
```

(Trọng số theo báo cáo mẫu, có thể chỉnh theo kết quả thử nghiệm.)

#### 6.4. Bảng đối thủ

Với mỗi đối thủ: số lần được nhắc, số lần được khuyên dùng, vị trí trung bình. Đối thủ được tổng hợp từ `providers_listed`, gộp tên trùng bằng chuẩn hóa tên.

---

### Module 7 – Tổng hợp & Action Plan (LLM)

**Đầu vào cho LLM:** số liệu đã tính sẵn (điểm, tỷ lệ, bảng đối thủ, danh sách phát hiện kỹ thuật, thuộc tính khen/chê, các nhóm điểm thấp) + một số đoạn bằng chứng.

**Đầu ra (JSON có cấu trúc, sau đó đưa vào PDF):**

1. **Nhận định tổng quan** (vài đoạn ngắn).
2. **Điểm mạnh cần giữ** và **điểm yếu chính**.
3. **Action plan**, mỗi việc gồm: mã việc, mô tả, nhóm (kỹ thuật / nội dung / thương hiệu), mức ưu tiên (cao/trung bình/thấp), lý do (gắn với số liệu cụ thể), mức độ nỗ lực (S/M/L).

**Quy tắc:**
- LLM **không** được tự bịa số; mọi con số lấy từ dữ liệu đưa vào.
- Mỗi khuyến nghị phải trỏ tới một phát hiện hoặc một nhóm câu hỏi cụ thể.
- Khuyến nghị kỹ thuật có thể lấy từ **thư viện khuyến nghị cố định** (vd: "Bổ sung Organization schema + sameAs"), LLM chỉ chọn và sắp ưu tiên, giảm rủi ro nói lan man.
- Các thống kê có trích nguồn nghiên cứu (kiểu "67% trích dẫn của ChatGPT…") **cần được kiểm chứng nguồn** trước khi đưa vào báo cáo gửi khách.

---

### Module 8 – Báo cáo PDF

#### 8.1. Cấu trúc đề xuất (gọn hơn báo cáo mẫu 393 trang)

| Phần | Nội dung |
|---|---|
| 1. Trang bìa | Website, ngày audit, ngày đo |
| 2. Kết quả tóm tắt | Điểm tổng, điểm kỹ thuật, điểm hiển thị, 3 phát hiện quan trọng nhất |
| 3. Điểm kỹ thuật | Biểu đồ 6 nhóm D1–D6, bảng tiêu chí đạt/không đạt |
| 4. Điểm hiển thị | Điểm theo AI, theo nhóm câu hỏi, **tách câu có/không có tên thương hiệu**, các tỷ lệ |
| 5. Đối thủ | Bảng nhắc/khuyên dùng/vị trí; thuộc tính khen/chê |
| 6. Action plan | Danh sách việc theo ưu tiên |
| 7. Phương pháp & giới hạn | Số câu hỏi, số lượt, số lượt thiếu, khoảng dao động, lưu ý API ≠ giao diện chat |
| Phụ lục | Chi tiết từng câu hỏi: nguyên văn trả lời, nguồn trích dẫn, mức hiển thị (có thể xuất file riêng thay vì nhồi vào PDF chính) |

#### 8.2. Cách làm

- Dựng báo cáo bằng **HTML + CSS → PDF** (Playwright/Chromium print) để dễ làm đẹp và biểu đồ (Chart.js/ECharts hoặc SVG).
- Template tách riêng, có thể đổi logo/màu sau này cho bản agency.

---

## 5. Kiến trúc đề xuất cho MVP

### 5.1. Sơ đồ

```
┌────────────┐     ┌──────────────────────────────────────────┐
│  UI / CLI  │────►│               API (FastAPI)              │
└────────────┘     │  tạo audit_run · xem trạng thái · tải PDF│
                   └───────┬──────────────────────────────────┘
                           │ đẩy job
                           ▼
                   ┌────────────────┐
                   │ Hàng đợi (Redis)│
                   └───────┬────────┘
        ┌──────────────────┼───────────────────────┐
        ▼                  ▼                       ▼
┌───────────────┐  ┌─────────────────┐   ┌────────────────────┐
│ Worker: Crawl │  │ Worker: Collect │   │ Worker: Analyze    │
│ + Tech checks │  │ (3 AI APIs)     │   │ (LLM classify)     │
└──────┬────────┘  └────────┬────────┘   └─────────┬──────────┘
       │                    │                       │
       └────────────┬───────┴───────────────────────┘
                    ▼
        ┌──────────────────────┐        ┌───────────────────┐
        │ PostgreSQL           │        │ Object storage     │
        │ (run, câu hỏi, kết   │        │ (raw response,     │
        │  quả, điểm)          │        │  HTML crawl, PDF)  │
        └──────────┬───────────┘        └───────────────────┘
                   ▼
        ┌──────────────────────┐
        │ Worker: Score +      │
        │ Synthesize + Report  │
        └──────────────────────┘
```

### 5.2. Công nghệ đề xuất

| Lớp | Đề xuất | Lý do |
|---|---|---|
| Ngôn ngữ chính | Python | Hệ sinh thái crawl, xử lý văn bản, SDK của cả 3 AI |
| API | FastAPI | Nhẹ, nhanh, dễ viết |
| Hàng đợi / job | Celery + Redis (hoặc RQ/Arq cho đơn giản hơn) | Chạy nền hàng trăm lượt gọi, retry |
| Crawl | `httpx` + `selectolax`/`BeautifulSoup`, Playwright cho mẫu trang | HTTP thuần giống bot AI; headless cho trang cần render |
| Schema / JSON-LD | `extruct` hoặc tự parse | Trích structured data |
| CSDL | PostgreSQL | Dữ liệu quan hệ, truy vấn tổng hợp dễ |
| Lưu trữ file | S3-compatible (MinIO ở môi trường thử) | Lưu raw response, HTML, PDF |
| LLM client | SDK chính thức của từng nhà cung cấp, lớp `Provider` trừu tượng | Dễ thêm Perplexity sau |
| Validate JSON | Pydantic | Ép đúng schema phân loại |
| PDF | HTML/CSS → PDF bằng Playwright | Linh hoạt thiết kế |
| Biểu đồ | Chart.js/ECharts (render trong HTML) hoặc matplotlib | Nhúng vào PDF |
| Giao diện MVP | Giai đoạn đầu: CLI hoặc trang form đơn giản | Tập trung kiểm chứng giải pháp |

> Công nghệ chỉ là gợi ý; điều chỉnh theo stack hiện có của đội.

### 5.3. Mô hình dữ liệu (rút gọn)

```
audit_run(id, website_url, brand_name, aliases[], competitors[], market,
          language, repeat_count, status, created_at, config_json)

site_page(id, run_id, url, status, fetched_as(bot|browser), html_ref,
          schema_json, word_count, headings_json, ...)

tech_check(id, run_id, dimension(D1..D6), criterion, result, score, evidence)

question(id, run_id, text, category, has_brand_name, max_level, approved)

ai_response(id, run_id, question_id, platform, model, run_index,
            raw_ref, citations_json, status, tokens_in, tokens_out,
            latency_ms, created_at)

response_analysis(id, response_id, brand_mentioned, visibility_level,
                  brand_position, is_top3, brand_url_cited,
                  providers_json, attributes_json, evidence_quote,
                  confidence, human_label_json, reviewed)

score(id, run_id, scope(total|platform|category|branded|unbranded),
      scope_key, value, ci_low, ci_high)

action_item(id, run_id, code, title, description, category,
            priority, effort, evidence_ref)

report(id, run_id, pdf_ref, generated_at)
```

### 5.4. Trạng thái một lần chạy

`created → crawling → questions_ready → awaiting_approval → collecting → analyzing → scoring → reporting → done` (hoặc `failed` / `partial`).

Cho phép **chạy lại từng bước** (vd: chỉ phân tích lại mà không gọi lại AI) vì dữ liệu thô đã lưu – tiết kiệm chi phí khi chỉnh prompt phân loại.

---

## 6. Chi phí và hiệu năng

### 6.1. Công thức ước tính

```
Số lượt thu thập  = Q × P × R               (vd: 50 × 3 × 3 = 450)
Số lượt phân tích = số lượt thu thập        (≈ 450)
Số lượt tổng hợp  = vài lượt (Module 7)
Số lượt sinh câu hỏi = vài lượt (Module 3)

Chi phí ≈ Σ (token_in × giá_in + token_out × giá_out) + phí web search/lượt
```

- Lượt thu thập **có phí tìm kiếm web** và thường dùng nhiều token (kết quả tìm kiếm đưa vào ngữ cảnh) → thường là khoản lớn nhất.
- Lượt phân tích có thể dùng model nhỏ/rẻ hơn, miễn là tỷ lệ khớp với người chấm đạt yêu cầu.

### 6.2. Cách chốt con số thật

Trong tuần đầu, **chạy thử 20–30 lượt** cho mỗi nền tảng, ghi `token_usage` và `latency`, rồi ngoại suy chi phí và thời gian cho một báo cáo đầy đủ. Dùng con số này để quyết định `repeat_count` (2 hay 3) và định giá sau này.

### 6.3. Thời gian chạy

Mục tiêu: một báo cáo hoàn thành trong thời gian chấp nhận được (đề xuất < 30 phút/lần chạy, chạy nền). Cần đo thực tế rồi điều chỉnh mức song song hóa.

---

## 7. Tiêu chí thành công của MVP (đề xuất)

| Tiêu chí | Ngưỡng đề xuất | Ý nghĩa |
|---|---|---|
| Tỷ lệ lượt gọi thành công | ≥ 95% | Hệ thống thu thập đủ ổn định |
| Tỷ lệ câu trả lời có citation | Ghi nhận theo từng AI | Xác định AI nào cho nguồn đủ dùng |
| Tỷ lệ khớp LLM–người ở `brand_mentioned`, `is_top3`, `brand_url_cited` | ≥ 95% (phần lớn do code) | Các trường khách quan phải gần như chính xác |
| Tỷ lệ khớp ở `visibility_level` (recommended/evaluated/...) | ≥ 80–85% | Trường mang tính diễn giải |
| Độ ổn định điểm giữa các lần chạy | Khoảng dao động ≤ ±7 (như báo cáo mẫu) hoặc tốt hơn | Điểm đủ tin cậy để so sánh |
| Chi phí mỗi báo cáo | Trong ngân sách đội đặt ra | Khả thi để triển khai thương mại |
| Đánh giá của người đọc báo cáo | Hiểu được kết quả và biết bắt đầu từ đâu | Báo cáo hữu ích |
| Kiểm tra hợp lý (sanity check) | Website tốt/được biết đến hơn → điểm cao hơn | Điểm phản ánh thực tế |

> Các ngưỡng trên là đề xuất, cần được lead và đội thống nhất trước khi bắt đầu.

---

## 8. Rủi ro và cách giảm thiểu

| Rủi ro | Cách giảm thiểu |
|---|---|
| Câu trả lời AI thay đổi giữa các lần hỏi | Lặp 2–3 lần, báo khoảng dao động, không kết luận từ chênh lệch nhỏ |
| API ≠ giao diện chat nên kết quả có thể khác thực tế người dùng thấy | Ghi rõ trong báo cáo; có thể so sánh thủ công một mẫu nhỏ |
| LLM phân loại sai | Phần khách quan làm bằng code; chấm lại mẫu bằng người; lưu confidence |
| Câu hỏi không đúng thị trường | Người duyệt bộ câu hỏi bắt buộc; sinh dựa trên nội dung website |
| Điểm bị thổi phồng bởi câu hỏi có tên thương hiệu | Tách điểm có/không có tên thương hiệu |
| Chi phí vượt dự kiến | Đo thử sớm; dùng model rẻ cho bước phân loại nếu đạt độ khớp |
| API thay đổi / model bị ngừng | Lớp `Provider` trừu tượng, model đặt trong config |
| Rate limit / lỗi mạng | Retry + backoff, đánh dấu lượt thiếu, chạy lại phần thiếu |
| Crawl bị chặn / website phụ thuộc JavaScript nặng | So sánh bản bot và bản trình duyệt, ghi rõ giới hạn trong báo cáo |
| Số liệu nghiên cứu trích dẫn trong khuyến nghị chưa kiểm chứng | Rà soát nguồn trước khi đưa vào báo cáo gửi khách |
| Khách kỳ vọng "mua xong sẽ được AI nhắc đến" | Định vị là công cụ đo và định hướng hành động, không cam kết kết quả |

---

## 9. Kế hoạch thực hiện (đề xuất, điều chỉnh theo nhân lực)

| Tuần | Mục tiêu | Kết quả |
|---|---|---|
| 1 | Dựng khung, thử gọi API 3 AI có web search, lưu raw + citations; chạy thử 20–30 lượt để đo chi phí/độ trễ | Script thu thập hoạt động; số liệu chi phí ban đầu |
| 2 | Sinh câu hỏi + duyệt; thu thập đủ ~450 lượt cho 1–2 website; viết schema + prompt phân loại; chấm tay mẫu để đo độ khớp | Bộ dữ liệu đã phân loại; tỷ lệ khớp LLM–người |
| 3 | Module crawl + technical checks (D1–D6); module chấm điểm | Điểm kỹ thuật và điểm hiển thị tính bằng code |
| 4 | Tổng hợp action plan (LLM) + template PDF + biểu đồ | PDF báo cáo đầu tiên |
| 5 | Chạy trên 3–5 website thật (gồm cả website đã biết là mạnh/yếu); đo độ ổn định, chi phí | Bảng kết quả kiểm chứng Q1–Q6 |
| 6 | Tổng kết, đề xuất chỉnh thang điểm; quyết định tiếp tục / điều chỉnh / dừng | Báo cáo đánh giá MVP |

Nếu cần gấp, có thể rút gọn: bỏ giao diện, chạy bằng CLI, báo cáo PDF dùng template đơn giản.

---

## 10. Các điểm cần chốt với lead

1. **Model cụ thể** cho từng nền tảng và cho bước phân loại.
2. **Số lần lặp** (2 hay 3) và **số câu hỏi** (50 cố định hay thay đổi theo ngành).
3. **Thị trường và ngôn ngữ mục tiêu** của MVP (Việt, Anh, hay cả hai).
4. **Bộ câu hỏi:** sinh tự động hoàn toàn hay có người duyệt (đề xuất: có duyệt).
5. **Ngưỡng thành công** ở mục 7.
6. **Website thử nghiệm:** chọn 3–5 website, gồm cả website nội bộ (Twendee) và vài website bên ngoài đã biết mức độ.
7. **Báo cáo:** ngôn ngữ, độ dài, có phụ lục chi tiết hay không.
8. **Đã có engine/báo cáo mẫu nội bộ** (file mẫu có metadata "Rock Engine") để tái sử dụng chưa, hay làm mới hoàn toàn.
9. **Ngân sách API** cho giai đoạn thử nghiệm.

---

## Phụ lục A – Gợi ý prompt phân loại (khung)

```
Bạn là bộ phân loại. Nhận: câu hỏi, câu trả lời của AI, tên thương hiệu và alias,
danh sách đối thủ đã biết.
Chỉ trả về JSON đúng schema. Không giải thích thêm.

Định nghĩa mức hiển thị:
- recommended: AI chủ động đề xuất thương hiệu cho nhu cầu của người hỏi.
- evaluated: AI phân tích ưu/nhược của thương hiệu nhưng không khuyên rõ.
- positioned: AI mô tả vị thế/phân khúc của thương hiệu.
- mentioned: chỉ nhắc tên.
- absent: không nhắc tên thương hiệu.
Quy tắc: nếu không chắc, chọn mức thấp hơn và hạ confidence.
evidence_quote: trích đoạn ngắn nhất trong câu trả lời để chứng minh mức đã chọn.
```

(Bổ sung ví dụ mẫu cho từng mức trước khi dùng thật.)

## Phụ lục B – Danh sách kiểm tra kỹ thuật khởi điểm

- **D1:** robots.txt có chặn bot AI không · sitemap có/đủ · nội dung có trong HTML ban đầu · schema cơ bản · PDF quan trọng có bản HTML.
- **D2:** có FAQ · heading dạng câu hỏi · đoạn mở đầu trả lời thẳng · độ dài khối 200–400 từ · bảng có header · danh sách · đoạn tự đứng độc lập · viết tắt được giải thích.
- **D3:** trang mồ côi · liên kết hai chiều · schema Organization/WebSite · Author/Publisher · rating/price structured data · trang About · thương hiệu nêu rõ.
- **D4:** số liệu/500 từ · nguồn trích dẫn · trích lời chuyên gia · dữ liệu độc quyền.
- **D5:** Organization schema · `sameAs` · LinkedIn · Wikipedia/Wikidata · nền tảng đánh giá · business listing · mô tả thương hiệu nhất quán.
- **D6:** ngày cập nhật hiển thị · `dateModified` · năm gần nhất trong nội dung.
