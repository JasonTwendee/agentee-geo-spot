# Agentee GEOSpot — Tài liệu Bàn giao Kỹ thuật & Hướng dẫn Tiếp tục Phát triển (AI Handoff)

> **Cập nhật deployment (2026-11-26):** dự án đã có Docker + Nginx basic auth; production chạy Node 24 với `server.js` (esbuild bundle). Xem [`deploy/README.md`](deploy/README.md), [`README.md`](README.md) và [`docs/ai/`](docs/ai/) để biết lệnh hiện hành.
>
> Tài liệu này tổng hợp toàn bộ kiến trúc, cấu trúc thư mục, API, mô hình AI, logic chấm điểm, cách chạy trên máy cá nhân và danh sách các phần còn dang dở để bạn (hoặc AI coding assistant trên máy cá nhân) tiếp tục phát triển ngay.

---

## 1. Tổng quan sản phẩm

**Agentee GEOSpot (GEO Audit)** là nền tảng kiểm toán mức độ hiện diện của thương hiệu trên các hệ thống AI Search (**Gemini, ChatGPT, Claude, DeepSeek**).

Ứng dụng nhận đầu vào là **Website URL + Tên thương hiệu + Thị trường/Ngôn ngữ**, sau đó thực hiện pipeline 4 bước:
1. **Crawl & Chấm điểm Kỹ thuật (D1–D6, thang 100):** Đọc `robots.txt`, `sitemap.xml` / `sitemap_index.xml`, cào HTML thô bằng bot User-Agent (`ChatGPT-User/1.0`) để đánh giá khả năng bot AI đọc hiểu website.
2. **Sinh & Duyệt bộ câu hỏi:** LLM tạo bộ câu hỏi chia 5 nhóm (`brand`, `comparison`, `category`, `buying_advice`, `problem_solving`); người dùng duyệt/sửa trước khi thu thập.
3. **Thu thập câu trả lời AI (có Web Search) & Phân loại:** Gửi câu hỏi tới tối đa 4 nền tảng AI, giải mã & kiểm tra link nguồn trích dẫn (`citations`), rồi phân tích có cấu trúc (thứ hạng Top 3/5/10, mức hiển thị 0–100, danh sách đối thủ `providers_listed`, trích dẫn bằng chứng).
4. **Tính điểm, Action Plan & Xuất PDF:** Tách điểm Branded vs Unbranded, tính điểm từng hệ thống AI (`/100`), lập ma trận so sánh Thương hiệu vs Đối thủ, sinh Action Plan ưu tiên và xuất báo cáo A4 PDF.

---

## 2. Tech Stack & Dependencies

- **Runtime:** Node.js (khuyến nghị `>= 20` hoặc `22+`, hỗ trợ ESM + `tsx`).
- **Backend:** Express `^4.21.2` chạy chung cổng `3000` với Vite middleware ở dev (`tsx server.ts`) và serve `dist/` ở production (`npm run build` + `node server.js` / `npm start`).
- **Frontend:** React `19`, TypeScript, Vite `^8.3.0`, Tailwind CSS v4 (`@tailwindcss/vite`), `lucide-react`.
- **HTML Crawler:** `cheerio` + `fetch` có kiểm tra bảo mật SSRF (`server/urlSecurity.ts`).
- **AI SDK / REST:**
  - Google Gemini: SDK chính thức `@google/genai` (`^3.6.1`)
  - OpenAI (ChatGPT), Anthropic (Claude), DeepSeek: HTTP REST trực tiếp qua `fetch` (không cài thêm SDK ngoài).
- **Xuất PDF:** `html2canvas-pro` + `jspdf` (`src/lib/pdfExport.ts` + `src/lib/pdfPagination.ts`).
- **Unit Test:** Node.js built-in test runner (`node:test` + `node:assert/strict`) chạy qua `npx tsx --test`.

---

## 3. Hướng dẫn cài đặt & chạy trên máy cá nhân

### Bước 1: Cài dependencies
```bash
npm install
```

### Bước 2: Tạo file `.env` ở thư mục gốc
Copy từ `.env.example` sang `.env` và điền các API key của bạn:

```env
GEMINI_API_KEY="your_gemini_key"
OPENAI_API_KEY="your_openai_key"
ANTHROPIC_API_KEY="your_anthropic_key"
DEEPSEEK_API_KEY="your_deepseek_key"
APP_URL="http://localhost:3000"
PORT=3000
```

> Lưu ý: Tối thiểu cần ít nhất 1 API key (khuyến nghị có `GEMINI_API_KEY` để sinh câu hỏi, phân loại JSON và Action Plan nhanh/rẻ; nếu thiếu Gemini, backend đã có cơ chế fallback sang OpenAI/Anthropic/DeepSeek).

### Bước 3: Chạy dev server
```bash
npm run dev
```
Mở trình duyệt tại `http://localhost:3000`.

### Bước 4: Các lệnh kiểm tra & build
```bash
# Kiểm tra TypeScript
npm run lint

# Build frontend ra thư mục dist/
npm run build

# Chạy production (sau khi build)
NODE_ENV=production npm start

# Chạy toàn bộ 25 unit tests
npx tsx --test src/lib/scoring.test.ts src/lib/pdfPagination.test.ts server/urlSecurity.test.ts server/aiHelpers.test.ts server/citationResolver.test.ts
```

---

## 4. Kiến trúc thư mục & Vai trò từng file

```text
.
├── server.ts                      # Entry point Express + API routes (/api/*) + Vite/static serving
├── package.json
├── .env.example                   # Khai báo biến môi trường mẫu
├── data/
│   ├── audits.json                # Lưu trữ các phiên Audit (JSON file persistence)
│   └── ai-cache.json              # Cache đĩa 24h cho kết quả AI, phân loại & blueprint
├── server/
│   ├── store.ts                   # AuditStore (CRUD trên audits.json) + điều phối pipeline async
│   ├── crawler.ts                 # Bộ cào HTTP + cheerio chấm điểm kỹ thuật D1–D6 (100 điểm)
│   ├── aiClients.ts               # Tích hợp 4 hãng AI (Gemini, ChatGPT, Claude, DeepSeek) + Retry/Pacing
│   ├── aiHelpers.ts               # Helpers thuần: chọn model Claude, prompt Top 10, pause_turn/max_tokens, fallback
│   ├── citationResolver.ts        # Giải mã link redirect (vd Gemini grounding) & check HTTP sống/404
│   ├── aiCache.ts                 # Disk cache 24h giảm chi phí gọi API lặp lại
│   ├── urlSecurity.ts             # Chống SSRF (chặn localhost/IP nội bộ, validate redirect hop)
│   ├── seedData.ts                # Dữ liệu mẫu ban đầu (Twendee Software)
│   └── *.test.ts                  # Unit tests cho backend
└── src/
    ├── App.tsx                    # State chính, polling tiến độ phiên audit, điều hướng 5 tab + PDF
    ├── types/audit.ts             # Toàn bộ TypeScript interfaces cho AuditRun, Technical, Scores, Citations
    ├── lib/
    │   ├── scoring.ts             # Thuật toán chấm điểm GEO, tách Branded/Unbranded, Ma trận đối thủ, Phụ lục
    │   ├── pdfPagination.ts       # Thuật toán cắt trang A4 thông minh tránh cắt đôi dòng bảng
    │   ├── pdfExport.ts           # Render DOM sang PDF nhiều trang A4 có header/footer
    │   └── *.test.ts              # Unit tests cho frontend logic
    └── components/
        ├── Sidebar.tsx            # Danh sách phiên audit + công thức điểm
        ├── NewAuditModal.tsx      # Form khởi tạo gọn 1 bước (URL, thương hiệu, đối thủ, AI chọn chạy)
        ├── PipelineBanner.tsx     # Thanh tiến trình 4 bước (Crawl -> Câu hỏi -> Thu thập -> Báo cáo)
        ├── OverviewTab.tsx        # Tổng quan điểm, Scorecards từng AI, Branded vs Unbranded, Ma trận đối thủ
        ├── TechnicalTab.tsx       # Chi tiết D1–D6 + bảng các trang đã crawl (HTTP status, JS Shell)
        ├── QuestionsTab.tsx       # Duyệt / thêm / sửa / xóa / sinh lại bộ câu hỏi
        ├── EvidenceQATab.tsx      # Nguyên văn trả lời AI, trạng thái link trích dẫn (sống/404) & Human QA
        ├── ActionPlanTab.tsx      # Danh sách khuyến nghị ưu tiên (Cao/TB/Thấp, Effort S/M/L)
        └── ReportPdfTab.tsx       # Giao diện báo cáo A4, Phụ lục tóm tắt gọn & nút Xuất PDF / In / JSON
```

---

## 5. Chi tiết kỹ thuật các luồng cốt lõi

### 5.1. API Endpoints (`server.ts`)
- `GET /api/health` — Kiểm tra server & các API key nào đang sẵn sàng (`gemini`, `chatgpt`, `claude`, `deepseek`).
- `GET /api/audits` & `GET /api/audits/:id` — Lấy danh sách / chi tiết 1 phiên audit.
- `POST /api/report-blueprint` — Sinh khung đề xuất báo cáo (hiện đã có fallback deterministic).
- `POST /api/audits` — Tạo phiên mới và chạy nền bước Crawl + Sinh câu hỏi (`executeCrawlAndQuestionsPipeline`).
- `POST /api/audits/:id/crawl` — Crawl lại kỹ thuật D1–D6.
- `POST /api/audits/:id/questions/generate` & `PUT /api/audits/:id/questions` — Sinh lại / cập nhật duyệt câu hỏi.
- `POST /api/audits/:id/run` — Chạy nền thu thập AI + phân loại + chấm điểm + tổng hợp Action Plan (`executeCollectAnalyzeAndReportPipeline`).
- `POST /api/audits/:id/reanalyze` — Phân loại & tính lại điểm từ `raw_response` sẵn có (không tốn tiền gọi lại AI search).
- `POST /api/audits/:id/qa` — Lưu kết quả rà soát thủ công của con người (`human_label`) và tính tỷ lệ khớp QA.
- `POST /api/audits/:id/synthesize` — Tổng hợp lại Executive Summary & Action Plan.
- `DELETE /api/audits/:id` — Xóa phiên audit.
- Lưu ý: Mọi lỗi hoặc route `/api/*` không tồn tại đều trả JSON chuẩn (không trả HTML `<!doctype`).

### 5.2. Cách gọi từng AI & tối ưu chi phí (`server/aiClients.ts`)
- **Gemini:** `@google/genai` (`ai.models.generateContent`), model `gemini-3.1-flash-lite` (fallback `gemini-4-hydrogen`), bật `tools: [{ googleSearch: {} }]` và `ThinkingLevel.LOW`.
- **ChatGPT (OpenAI):** `fetch` tới OpenAI Responses API (`https://api.openai.com/v1/responses`), model `gpt-4.1-mini` (fallback `gpt-4o-mini`), bật tool `web_search` (`search_context_size: 'low'`) và `prompt_cache_key`.
- **Claude (Anthropic):** `fetch` gọi `GET /v1/models` tự dò model khả dụng trên key (ưu tiên `claude-haiku-5-5` -> `claude-haiku-4-5-20251001` -> `claude-sonnet-4-6`), gọi `POST /v1/messages` với:
  - Prompt caching (`anthropic-beta: prompt-caching-2024-07-31`, `cache_control: ephemeral`)
  - Web Search tool (`web_search_20250305` / fallback `web_search_20260209`, `max_uses: 2`)
  - Tự tắt suy luận ngầm (`thinking: { type: 'disabled' }`) khi model hỗ trợ + `max_tokens: 3000`
  - Vòng lặp nối tiếp khi gặp `stop_reason === 'pause_turn'` hoặc `'max_tokens'` (tối đa 2 lượt) để tránh cắt chữ tiếng Việt.
- **DeepSeek:** `fetch` 3 lớp fallback để đảm bảo có tìm kiếm web:
  1. `https://api.deepseek.com/anthropic/v1/messages` (`deepseek-flash` + `deepseek_web_search`)
  2. `https://api.deepseek.com/responses` (`deepseek-chat` + `web_search`)
  3. `https://api.deepseek.com/v1/tools/search` + `https://api.deepseek.com/chat/completions`
- **Điều tiết tốc độ & Cache:** `schedulePlatformCall` giãn cách tối thiểu giữa các request cùng nền tảng + `withRetry` backoff theo `retryDelay` + `aiCache` lưu đĩa 24h ở `data/ai-cache.json`.

### 5.3. Thuật toán chấm điểm (`src/lib/scoring.ts`)
- **GEO Total:** `0.4 × Technical Score + 0.6 × Visibility Score`.
- **Điểm từng câu trả lời (`VISIBILITY_LEVEL_POINTS`):**
  - `recommended`: 100 · `evaluated`: 80 · `positioned`: 65 · `linked`: 50 · `mentioned`: 35 · `source_only`: 15 · `absent`: 0.
- **Tách Branded vs Unbranded:** Nhóm `brand`/`comparison` tách riêng khỏi nhóm `category`/`buying_advice`/`problem_solving` để tránh điểm tổng bị thổi phồng.
- **Lượt gọi lỗi (`status !== 'success'`):** Loại khỏi mẫu số tính điểm (không phạt thành `absent`).
- **Ma trận đối thủ:** Tự gộp biến thể tên (`normalizeProviderName`), bao gồm cả thương hiệu gốc (`is_self: true`) để so sánh trực tiếp số lần nhắc, số lần khuyên dùng, vị trí TB và Share of Mentions.
- **Tỷ lệ Top 10 / Top 5 / Top 3 & Replaced Rate:** Tính trên các câu trả lời hợp lệ; `Replaced Rate` đo tỷ lệ câu trả lời AI gợi ý đối thủ nhưng thương hiệu vắng mặt.

### 5.4. Bảo mật URL & Làm sạch Citation (`server/urlSecurity.ts`, `server/citationResolver.ts`, `server/crawler.ts`)
- Kiểm tra DNS & chặn toàn bộ IP loopback/private/link-local trước khi fetch (chống SSRF).
- **Citation Resolver:** Giải mã link chuyển hướng trung gian (như `vertexaisearch.cloud.google.com/grounding-api-redirect/...`), xóa tham số tracking (`utm_*`, `fbclid`, `gclid`), kiểm tra HTTP status (`is_alive`) để gắn nhãn link 404/lỗi trên UI và loại khỏi phụ lục PDF, đồng thời tính lại chính xác `is_brand_domain`.
- **Crawler:** Chỉ gắn `evidence_url` cho `robots.txt` và `sitemap` khi trả về HTTP 200; hỗ trợ `sitemap_index.xml` con; không crawl link từ trang 404 và tách trang lỗi `>= 400` khỏi phần chấm điểm nội dung D2–D6.

---

## 6. Các phần còn dang dở & Hướng phát triển tiếp (Backlog cho AI ở máy cá nhân)

Dưới đây là các hạng mục chưa làm hoặc đang ở mức MVP cần triển khai tiếp để đưa lên production:

1. **Crawler Headless Browser (Playwright) cho SPA/CSR (Ưu tiên cao):**
   - *Hiện trạng:* `server/crawler.ts` mới crawl bằng HTTP `fetch` + `cheerio` và gắn cờ `is_js_shell` khi thấy trang SPA ít text (`wordCount < 60`).
   - *Cần làm:* Tích hợp Playwright headless để render mẫu ~5–10 trang quan trọng (Trang chủ, Dịch vụ, About, Case Study), so sánh trực tiếp lượng nội dung **Bot HTML thấy vs Trình duyệt người dùng thấy** (CSR Gap) và tính chính xác vào tiêu chí `D1-2`.

2. **Chuyển từ JSON File sang Database thực thụ & Multi-user Auth (Ưu tiên cao):**
   - *Hiện trạng:* Lưu toàn bộ vào `data/audits.json` và `data/ai-cache.json` (dễ xung đột ghi file nếu chạy nhiều worker hoặc nhiều user đồng thời).
   - *Cần làm:* Migrate `AuditStore` và `aiCache` sang **PostgreSQL (Drizzle/Prisma)** hoặc **SQLite (`better-sqlite3`)**; bổ sung đăng nhập (Auth), phân quyền workspace/agency và quản lý theo từng khách hàng.

3. **Xuất PDF Vector sắc nét từ Server (Playwright PDF) thay cho ảnh Raster:**
   - *Hiện trạng:* `src/lib/pdfExport.ts` dùng `html2canvas-pro` chụp ảnh DOM gắn vào `jsPDF` (chữ trong PDF là ảnh bitmap, dung lượng file lớn và không bôi đen copy text được).
   - *Cần làm:* Tạo route `GET /api/audits/:id/pdf` trên backend dùng Playwright `page.pdf({ format: 'A4', printBackground: true })` (kết hợp `@media print` CSS) để xuất PDF vector sắc nét, tìm kiếm/copy được chữ, nhẹ hơn và giữ được link bấm trực tiếp.

4. **Theo dõi định kỳ & So sánh lịch sử (Time-series & Diff):**
   - *Hiện trạng:* Mỗi Audit chạy độc lập, chưa có lịch sử theo dõi biến động của cùng 1 domain theo thời gian.
   - *Cần làm:* Nhóm các phiên audit theo `domain`, cho phép lập lịch chạy lại định kỳ (cron), vẽ biểu đồ xu hướng `GEO Total` / `Unbranded Score` theo tuần/tháng và highlight đối thủ mới nổi / tụt hạng.

5. **Nâng cấp kiểm tra kỹ thuật D2–D6 bằng LLM (các mục đánh dấu 🤖 trong spec):**
   - *Hiện trạng:* Các tiêu chí BLUF (`D2-2`), RAG chunks (`D2-3`), trích dẫn chuyên gia (`D4-3`), Information Gain (`D4-4`) đang dùng heuristic regex đơn giản.
   - *Cần làm:* Dùng LLM chấm định tính trên mẫu 3–5 trang chính để tăng độ chính xác của nhận định kỹ thuật và sinh gợi ý sửa nội dung cụ thể từng trang.

6. **Quản lý API Key & Chi phí trên giao diện + Nền tảng thứ 5 (Perplexity):**
   - *Hiện trạng:* API key đọc từ `.env`; mới hỗ trợ Gemini, ChatGPT, Claude, DeepSeek.
   - *Cần làm:* Thêm bảng ước tính chi phí USD theo bảng giá từng model trong Telemetry, bổ sung **Perplexity Sonar API** (web search native), và cho phép cấu hình API key an toàn / chọn model mặc định theo từng workspace.

7. **Streaming tiến độ (SSE) & Hàng đợi chạy nền bền vững (Job Queue):**
   - *Hiện trạng:* Frontend poll `/api/audits/:id` định kỳ và pipeline chạy in-memory (`void execute...`) — nếu server restart giữa chừng thì tác vụ đang chạy sẽ bị dừng ở trạng thái `collecting`.
   - *Cần làm:* Dùng hàng đợi bền vững (SQLite job table hoặc BullMQ/Redis) có khả năng resume khi server khởi động lại, kết hợp Server-Sent Events (SSE) đẩy log tiến độ real-time.

8. **White-label Agency Branding cho Báo cáo PDF:**
   - Cho phép tùy biến logo công ty/agency, màu thương hiệu, thông tin người phụ trách trên trang bìa & chân trang báo cáo PDF.

---

## 7. Lưu ý cho AI ở máy cá nhân khi tiếp tục sửa code

1. Luôn giữ quy tắc **không hardcode API key** và mọi URL đầu vào từ user phải đi qua `validatePublicUrl` / `safeFetchPublicUrl` (`server/urlSecurity.ts`).
2. Logic thuần (chấm điểm, parser, phân trang, resolver) đặt trong `src/lib/*` hoặc `server/*Helpers.ts` và luôn có test `*.test.ts` đi kèm (`npx tsx --test`).
3. Không trộn hàm kiểm tra tên/domain bằng LLM thay cho code xác định (`detectBrandMention`, `isDomainMatch`).
4. Khi sửa backend hoặc frontend xong, luôn chạy `npm run lint`, `npm run build` và toàn bộ 5 file test trước khi kết luận.
