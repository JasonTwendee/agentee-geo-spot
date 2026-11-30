# UI Audit — Agentee GEOSpot

**Ngày:** 30/11/2026  
**Phạm vi:** brand workspace, tiến trình nhiều lần audit, 5 tab audit, báo cáo PDF, desktop 1440px, mobile 390px.  
**Tài liệu tham chiếu:** `../DESIGN-miro.md` (Miro design analysis).

## Cập nhật 30/11/2026 — Mode output & cost optimization

- **Mode config mới:** Low 10 câu ×1 ×2 AI mặc định (tối đa 3); Medium 25 ×1 ×3 AI; High 50 ×1 + selective retry tối đa 10 câu ×2 ×3 AI.
- **Platform cap:** Low mặc định ChatGPT + DeepSeek, tối đa 3; Medium/High mặc định 3; user được chọn 1–3, server và modal cùng enforce.
- **Output matrix:** Low = snapshot + Top 3 + 3 actions, không IAB full/technical detail/appendix, PDF 3–4 trang; Medium = Top 5 + citation + 10 recommendations + appendix, PDF 7–9 trang; High = Top 10 + full evidence + category insights + action plan đầy đủ, PDF 10–14 trang.
- **Selective retry:** High chọn tối đa 10 câu bất thường sau base classification, chạy thêm 2 lần/nền tảng; audit 1 AI thực tế cho 70 response (50 base + 10 câu ×2 retry), 10 câu có 3 mẫu.
- **Cost:** Low ~$0.22 (3 AI ~$0.33); Medium ~$0.80–1.05; High ~$2.24–2.99 (3 AI, tối đa 210 response).
- **Backend:** hybrid classification cho case brand vắng mặt rõ ràng; search budget Low/Medium 1, High 2; DataForSEO facts đưa vào question generation; cache response version 4.
- **Pagination:** Low PDF 3 trang; High 50 câu/70 response PDF 11 trang; Medium 9 trang; không pageerror.
- **Tests:** 58/58 pass; lint/build/deploy pass.

## Cập nhật theo feedback mới nhất (27/11/2026)

- **Process theo Brand:** sidebar nhóm theo **Brand**, mỗi brand có nhiều lần audit; tab **Tiến trình** hiển thị điểm GEO qua thời gian, delta, Technical Readiness / AI Visibility / khách đã biết tên / khách chưa biết tên và lịch sử audit.
- **Giữ title gốc:** tab **Tổng quan / Kỹ thuật / Câu hỏi / Bằng chứng / Kế hoạch**; pipeline 4 bước **Crawl kỹ thuật D1–D6 → Sinh & duyệt câu hỏi → Hỏi AI & phân tích → Chấm điểm & báo cáo**.
- **Nhận diện thương hiệu:** logo radar GEOSpot, deep teal `#0e4f45`, vàng `#ffd02f`, font **Be Vietnam Pro**, favicon SVG; logo trong sidebar, modal và PDF.
- **Nhận định trực diện:** Overview nêu thẳng **Điểm mạnh cần giữ** và **Điểm yếu cần xử lý**; điểm yếu dùng nền đỏ, chữ đỏ, số thứ tự đỏ và được đặt trước. Điểm yếu cũng xuất hiện trong PDF.
- **IAB 4P:** thêm panel Presence → Prominence → Portrayal → Persuasion, mức đo Exploratory/Directional, cảnh báo chỉ số chưa đo (Hallucination/Factual/Post-Citation CTR) và disclosure phương pháp trong report.
- **Report/PDF:** các mục 1.1 Điểm mạnh/điểm yếu, 1.2 IAB 4P, 1.3 Nhận định tổng quan + block “Vì sao khách chưa biết tên thấp” + card Google Business Profile nằm trong `article` xuất PDF; đã verify PDF 7–9 trang tùy số câu hỏi, có đủ các mục.
- **Smooth UX:** toast 4s cho create/delete/crawl/run/QA/synthesize/export; prefetch audit khi hover brand; cache audit 5 phút; scroll-to-top khi đổi tab; brand deep link `/brand-<domain>`; PDF export có overlay tiến trình; gzip JSON/JS/CSS + cache asset 1 năm.
- **Mobile:** pipeline compact “Bước X/4”, tab scroll có fade, brand drawer giữ mở khi chọn brand, touch target lớn hơn.
- **Ngôn ngữ:** UI mặc định tiếng Việt; các nhãn mục đã Việt hóa (Tiến trình khách hàng, Tóm tắt điều hành, Đối thủ cạnh tranh, Vận hành…). Thuật ngữ chuyên ngành giữ tiếng Anh trong ngoặc (Technical Readiness, AI Visibility, Presence/Prominence/Portrayal/Persuasion, Post-Citation CTR). Bỏ Branded/Unbranded, thay bằng **Khách đã biết tên** / **Khách chưa biết tên**. D1–D6 dùng nhãn Việt + thuật ngữ Anh trong ngoặc; câu hỏi giữ ngôn ngữ thị trường để đo đúng, kèm **bản dịch tiếng Việt** (nút **Dịch sang tiếng Việt**).
- **Dữ liệu mới:** cache câu trả lời 24h; hiển thị “Đo lúc …” và nút **Đo lại AI** để bỏ cache. Gemini text đã bật; Google Search grounding cần quota/billing nên tạm đặt `GEMINI_SEARCH_READY=false`.
- **Mức độ:** Low 10×1×10/2 AI mặc định (tối đa 3), Medium 25×1×20/3 AI, High 50×1+retry 10×2×30/3 AI.
- **Đã verify:** 58/58 test, lint/build pass; Playwright desktop/mobile không pageerror; PDF 7–9 trang có 1.1/1.2/1.3 + block Unbranded; brand progress chart, deep link, toast và cache/prefetch hoạt động; audit OpenAI Medium 50/50 và Claude Low 10/10 thành công (185 citations); D1–D6 Việt hóa, 10/10 câu hỏi Twendee có bản dịch tiếng Việt; provider selector 3 nền tảng (ChatGPT/Claude/DeepSeek), chọn tất cả/bỏ chọn và trạng thái disabled đúng; active-audit poll bypass cache 5 phút, banner chuyển đúng sang “Chờ duyệt” và hiện CTA “Chạy thu thập AI”; nút chạy gửi đúng `{"fresh":false}` (không còn lỗi circular JSON do React event); brand-type-aware checks (local_service vs b2b_software), technical-only recrawl, Lisa technical 68 → 90, không còn LinkedIn/Wikipedia cho tiệm nail; DataForSEO Google Maps local profile (5.0/5 · 350 reviews, card trong Overview/PDF, cost $0.002, cache 7 ngày); thuộc tính/ngành/category/evidence quote Việt hóa, PDF chỉ hiển thị bản dịch, toast không còn chữ “cache”, PDF Lisa 7–9 trang tùy số câu hỏi và không có trang gần trống; pagination giữ tiêu đề mục 1.1/2 với nội dung và không cắt sớm mục 4; modal tạo audit cuộn được ở 100% zoom, nút Bắt đầu kiểm toán luôn hiện; response được lưu dần và audit đang chạy tự resume sau restart; classification chỉ fallback Gemini khi OpenCode lỗi nên Medium 3 nền tảng không còn kẹt 30–40 phút ở bước phân loại.

## Trạng thái triển khai (2026-11-26)

- **Phase 1 — Done:** design tokens, shell, sidebar, pill tabs, form 2 cột, level cards, platform chips, mobile CTA, body scroll lock.
- **Phase 2 — Done:** Overview hero + pastel KPI, platform cards, findings, funnel, competitor matrix, D1–D6, telemetry cards; Technical summary/pastel dimensions/pill filters/ui-table.
- **Phase 3 — Done (một phần):** Questions dạng card full text; Evidence accordion + QA panel restyle; Action Plan dạng card + priority/category/effort pill; Report cover/action bar.
- **Phase 4 — Một phần:** contrast muted text, focus ring, responsive mobile, form a11y cơ bản. Chưa làm dark mode, master–detail Evidence, motion system, full WCAG audit.
- **Đã verify:** 58/58 test, lint/build pass, Playwright desktop/mobile không pageerror; form không còn brand/market/competitors. Form submit thật tạo audit OpenAI Medium 50/50 và Claude Low 10/10 thành công; PDF export 7–9 trang, ~2.4–3.6MB.

---

## 1. Kết luận nhanh

UI hiện tại **làm tốt phần chức năng**: thông tin đúng, nhiều dữ liệu, luồng rõ, dễ hiểu với người đã quen sản phẩm. Nhưng về mặt thẩm mỹ và trải nghiệm:

- **Form là điểm yếu nhất**: modal hẹp, select native, 4 platform box nặng, thiếu phân cấp, CTA xanh generic.
- **Dashboard mang tính “bảng dữ liệu” hơn “sản phẩm”**: nhiều card trắng giống nhau, chữ nhỏ, mật độ cao, thiếu điểm nhấn thị giác.
- **Mobile chưa được thiết kế lại**: CTA tạo audit bị giấu trong drawer, bảng nhiều cột bị bóp, chữ 11–12px.
- **Chưa có ngôn ngữ thương hiệu Miro**: thiếu yellow/black-pill/pastel card/typography geometric, bo góc nhỏ (8px), màu xanh Tailwind mặc định.

**Điểm tổng quan:** 6/10 — tốt để dùng nội bộ, chưa đủ “product-ready” để gửi khách/gọi vốn.

---

## 2. Điểm mạnh cần giữ

- Sidebar danh sách audit + trạng thái + điểm tổng: rõ ràng, hữu ích.
- Pipeline 4 bước ở đầu trang: giúp người dùng biết đang ở đâu.
- Cấu trúc 5 tab đúng nhu cầu: Tổng quan → Kỹ thuật → Câu hỏi → Bằng chứng → Kế hoạch.
- Dữ liệu phong phú: scorecard, ma trận đối thủ, citation, QA, D1–D6.
- Form đã đơn giản hóa đúng hướng: chỉ URL + mức độ + nền tảng.
- Nhiều thành phần đã có label, focus state, trạng thái disabled; nền tảng accessibility không tệ.

---

## 3. Vấn đề theo mức ưu tiên

### P0 — Form tạo audit

- Modal 689px, bố cục một cột, khoảng trắng dư ở hai bên; thiếu cảm giác “sản phẩm”.
- “Mức độ audit” vẫn là **select native**, option dài, khó so sánh Low/Medium/High.
- 4 platform box chiếm gần nửa form; 2 platform chưa cấu hình vẫn hiện to, gây nhiễu.
- Không hiển thị ước lượng **thời gian / số câu / cost** để người dùng chọn mức độ.
- CTA xanh `bg-blue-700`, không phải ngôn ngữ Miro (black pill).
- Mobile: nút “Tạo Audit mới” chỉ nằm trong sidebar drawer; người dùng phải mở menu mới thấy.
- Chưa có trạng thái “đang crawl” rõ trong modal sau khi submit; chỉ đóng modal rồi chờ pipeline.

### P1 — Brand & visual language

- Màu chủ đạo là xanh Tailwind + slate; không có dấu ấn thương hiệu.
- Thiếu logo mark/wordmark; header chỉ có text.
- Card bo 8px, viền xám mảnh, shadow gần như không có → phẳng và đơn điệu.
- Tất cả KPI cùng một kiểu card trắng; không phân biệt Technical / Visibility / Branded / Unbranded.
- Chữ 11–12px xuất hiện nhiều trong bảng; tương phản và khả năng đọc chưa đạt chuẩn dashboard cao cấp.
- Nút, tab, badge chưa dùng pill; thiếu hệ thống shape nhất quán.

### P1 — Dashboard hierarchy

- 4 KPI card ngang hàng; điểm GEO 51.8 không nổi bật hơn các chỉ số phụ.
- “Nhận định tổng quan” là một khối chữ dài; 3 findings nằm cột phải rất nhỏ.
- Bảng “Hiệu suất hiển thị theo hệ thống AI” chỉ có 1 dòng Claude → trông trống, dễ gây cảm giác thiếu dữ liệu.
- Bar chart mảnh, màu xanh đơn điệu; không có score ring/donut/legend rõ.
- Ma trận đối thủ tốt về nội dung nhưng trình bày giống bảng Excel.
- Technical tab: 24 tiêu chí trong một bảng dài, chữ nhỏ; nên gom theo D1–D6 và progressive disclosure.
- Evidence tab: 30 response lặp lại toàn bộ câu trả lời; rất dài, khó tìm, nên dùng master–detail.
- Questions tab: nội dung câu hỏi bị cắt bằng `truncate`, không có tooltip/expand.
- Action Plan: nội dung tốt nhưng bảng dày đặc, thiếu card/pill để quét nhanh.

### P2 — Mobile

- Sidebar ẩn; primary action “Tạo Audit mới” bị giấu.
- Bảng nhiều cột (Technical, Questions, Competitor) bị bóp hoặc tràn; chữ 11px.
- Top tab nav + mobile tab strip chiếm nhiều chiều cao.
- Modal form chiếm gần full màn hình nhưng vẫn dạng desktop thu nhỏ.
- Nên có bottom sheet/floating CTA, card layout cho bảng, và typography tối thiểu 13–14px.

### P2 — Accessibility & polish

- Nhiều text phụ dùng `text-slate-400/500` trên nền trắng; cần kiểm tra contrast 4.5:1.
- Touch target một số filter/chip nhỏ hơn 44px.
- Heading hierarchy trong tab chưa nhất quán (h2/h3 lẫn lộn).
- Animation gần như không có; nếu thêm cần tôn trọng `prefers-reduced-motion`.
- Báo cáo PDF nên có cover/branding nhất quán với UI mới.

---

## 4. Chuyển hóa Miro design sang GEOSpot

**Nguyên tắc:** Miro-inspired, không copy marketing page. Dashboard cần tin cậy, dễ đọc, mật độ dữ liệu cao; dùng chất Miro ở brand layer, không phá utility.

### Token đề xuất

| Vai trò | Màu |
|---|---|
| Ink / primary CTA | `#1c1c1e` |
| Canvas | `#ffffff` |
| Surface | `#f7f8fa` |
| Brand yellow | `#ffd02f` |
| Yellow light | `#fff4c4` |
| Blue (link/secondary) | `#4262ff` |
| Teal pastel | `#c3faf5` |
| Rose pastel | `#fde0f0` |
| Coral pastel | `#ffc6c6` |
| Lavender pastel | `#f5f3ff` |
| Hairline | `#e0e2e8` |
| Text secondary | `#555a6a` |
| Text muted | `#8e91a0` |

- **Primary button:** black pill `#1c1c1e`, white text, 44px.
- **Secondary:** outline pill, hairline-strong.
- **Yellow:** chỉ dùng cho logo mark, selected audit, score highlight, badge “AI”; **không** dùng làm nền CTA chính.
- **Pastel:** dùng làm nền KPI/feature card với chữ ink, không dùng cho text nhỏ trên trắng.

### Typography

- **Plus Jakarta Sans** (đã load) cho heading + body; gần Roobert hơn Public Sans hiện tại.
- **JetBrains Mono** cho số liệu/score.
- Scale đề xuất: 12 / 14 / 16 / 18 / 24 / 32 / 48; score 56–64.
- Không dùng chữ <12px; body table tối thiểu 13px, mobile 14px.

### Shape & spacing

- Button/tab/badge: `rounded-full`.
- Card thường: 16px; feature/KPI card: 24–28px.
- Input: 44px height, 8px radius, focus 2px blue.
- Spacing rhythm 4/8; card padding 24/32; section gap 32–48.
- Max width 1280, gutter 32.

### Component language

- Sidebar: logo mark vàng + wordmark; nút “Tạo Audit mới” black pill; audit đang chọn nền `#fff4c4`, viền/indicator vàng.
- Top nav: pill tabs; active black pill, inactive transparent.
- KPI: 4 pastel cards (Technical teal, Visibility yellow, Branded rose, Unbranded coral) + score hero.
- Tables: 13–14px, row height 44–48, status pill; mobile chuyển card.
- Form: 2 cột desktop; left context panel, right form; 3 level cards; platform chips; sticky footer black pill.
- Chart: score ring/donut cho GEO Total; bar chart pastel; legend rõ.

---

## 5. Hướng đề xuất

### Option A — Miro-inspired product UI (khuyến nghị)

- White canvas, black pill CTA, yellow brand accent, pastel KPI cards, 28px feature cards.
- Giữ sidebar và cấu trúc tab hiện tại, chỉ nâng cấp visual + hierarchy.
- Phù hợp B2B dashboard, vẫn đủ nghiêm túc để gửi khách/gọi vốn.

### Option B — Light minimal SaaS

- Ít màu, nhiều whitespace, card 16px, CTA đen.
- An toàn nhưng ít khác biệt; không tận dụng được Miro reference.

### Option C — Bold Miro marketing

- Dark sidebar, headline lớn, pastel cards dày, motion nhiều.
- Ấn tượng nhưng dễ ảnh hưởng khả năng đọc dashboard và tốc độ.

**Đề xuất chọn A.**

---

## 6. Kế hoạch cập nhật toàn diện

### Phase 1 — Design foundation + form (ưu tiên cao)

- Design tokens: màu, type, radius, spacing, shadow.
- Global shell: sidebar, header, pill tabs, buttons, badges, card primitives.
- Form mới: modal 2 cột, URL input lớn, 3 level cards (Low/Medium/High), platform chips, sticky footer, mobile full-screen.
- Mobile CTA: nút “Tạo Audit” trên header hoặc floating action.
- Kết quả: UI trông khác ngay, form hết “xấu”, mobile dùng được.

### Phase 2 — Overview + Technical

- Hero score + tier + insight; 4 pastel KPI cards.
- AI performance: card/score ring thay bảng 1 dòng.
- Competitor matrix: highlight self row, rank pill, share bar.
- Technical: summary D1–D6 + accordion theo nhóm, ẩn bảng chi tiết sau “Xem chi tiết”.
- Mobile: card layout, không bóp bảng.

### Phase 3 — Questions + Evidence + Action Plan

- Questions: row/card có full text, edit inline, filter chips; mobile stacked.
- Evidence: master–detail; danh sách response bên trái, panel chi tiết bên phải; mobile accordion.
- Action Plan: card/pill priority + effort; desktop vẫn có thể giữ table.
- Báo cáo PDF: cover/branding, section spacing, màu pastel nhẹ.

### Phase 4 — Polish + accessibility

- Contrast audit, focus states, keyboard, ARIA labels.
- 44px touch targets, reduced motion, print styles.
- Screenshot regression desktop/mobile.
- Cập nhật docs/ai + UI audit.

**Ước lượng:** 4 phase, mỗi phase có thể review độc lập; không big-bang rewrite.

---

## 7. Cần chốt trước khi làm

1. Chọn **Option A** (Miro-inspired) hay B/C?
2. Có giữ sidebar hiện tại không, hay chuyển dark sidebar?
3. Có cần dark mode không, hay chỉ light mode?
4. Có ưu tiên form + Overview trước, hay làm toàn bộ 4 phase liền?
5. Có cần giữ nguyên bố cục 5 tab hiện tại không?
