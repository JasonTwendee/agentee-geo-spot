# IDSD Intent Contract — Mode Output & Cost Optimization

## Intent

Tối ưu GEOSpot theo hướng: giảm chi phí gọi AI collection, tận dụng dữ liệu SEO/DataForSEO đã có, và làm cho output của Low / Medium / High khác nhau rõ ràng để bán cho agency marketing — nhưng không làm hỏng độ tin cậy hoặc các audit hiện có.

Mục tiêu cuối:
- Low: snapshot tổng quan, chi phí thấp, thời gian nhanh.
- Medium: báo cáo cạnh tranh đầy đủ vừa phải, mặc định cho khách hàng.
- High: audit chuyên sâu, nhiều bằng chứng và action plan chi tiết, có selective retry.

## Business Rules

1. Mode là nguồn cấu hình duy nhất cho số câu hỏi, số lần chạy, số trang crawl, số nền tảng tối đa và độ sâu báo cáo.
2. Low mặc định 2 nền tảng (ưu tiên ChatGPT + DeepSeek nếu khả dụng), nhưng user có thể chọn tối đa 3.
3. Medium/High tối đa 3 nền tảng; không dùng Gemini search khi `GEMINI_SEARCH_READY=false`.
4. Low/Medium chạy 1 lần/câu/nền tảng. High chạy 1 lần toàn bộ + selective retry tối đa 10 câu trọng yếu, 2 lần bổ sung.
5. DataForSEO Google Maps là ground truth cho factual local profile; không thay thế việc đo AI visibility.
6. Output depth là deterministic theo mode, không gọi thêm AI khi render PDF/UI.
7. Điểm giữa các mode không được trình bày như so sánh tuyệt đối; phải có nhãn phạm vi/độ tin cậy.
8. Rule-based/hybrid scoring được ưu tiên cho các trường hợp rõ ràng; LLM chỉ dùng khi cần semantic judgment.
9. Search budget theo mode: Low/Medium 1 search/call cho Claude; High 2 search/call.
10. Không phá vỡ dữ liệu audit cũ; field mới là optional và có default an toàn.

## Non-Goals

- Không thêm nhà cung cấp dữ liệu mới.
- Không đổi database/storage engine.
- Không viết lại toàn bộ report engine.
- Không tự động chạy High nếu ngân sách test chưa được duyệt; unit/integration test có thể dùng fixture.
- Không đảm bảo điểm số giữa các mode so sánh trực tiếp được.
- Không dùng LLM để tạo lại PDF/chart/table.

## Constraints

- Giữ tương thích `data/audits.json` và `AuditRunConfig` cũ.
- Không thay đổi các invariant bảo mật/SSRF.
- Không commit/push nếu người dùng không yêu cầu.
- Mọi thay đổi scoring/report phải có test.
- Phải giữ 46 test hiện có xanh và bổ sung test mới.
- Phải deploy qua `./deploy/deploy-to-server.sh`.
- Phải đảm bảo audit đang chạy không bị mất tiến độ khi deploy.

## Acceptance Criteria

- AC1: Tạo audit Low/Medium/High qua API trả đúng `question_count`, `repeat_count`, `max_crawl_pages`, platform cap và retry config.
- AC2: Low mặc định 2, cho phép tối đa 3; Medium/High tối đa 3; server và UI nhất quán.
- AC3: Low report chỉ gồm overview + Top 3 + vấn đề chính; không có IAB full, technical detail, appendix.
- AC4: Medium report có phân tích nhóm câu hỏi, Top 5 đối thủ, citation, tối đa 10 recommendations, appendix.
- AC5: High report có Top 10 đối thủ, full evidence appendix, action plan đầy đủ và phân tích nhóm câu hỏi sâu hơn.
- AC6: High selective retry chọn tối đa 10 câu, thêm 2 lần chạy/nền tảng; tổng response tối đa 210 với cấu hình 50 câu/3 AI.
- AC7: Resume sau restart giữ được response đã có, kể cả response retry; không chạy lại toàn bộ.
- AC8: Rule-based/hybrid classification không làm giảm độ chính xác trên các case rõ ràng; không crash khi thiếu analysis.
- AC9: DataForSEO local profile được đưa vào question generation context; câu hỏi factual trùng lặp được giảm.
- AC10: Search budget Low/Medium/High được áp dụng và có trong cache key.
- AC11: Audit cũ không có `audit_level` vẫn render an toàn với depth Medium mặc định.
- AC12: `npm run lint`, `npm test`, `npm run build` pass; deploy thành công; Playwright không pageerror; PDF Low/Medium/High đúng cấu trúc.

## Architecture Decision

### ADR-001 — Level config là source of truth

Dùng `AUDIT_LEVELS` mở rộng thay vì thêm cờ rải rác. Server luôn normalize theo level; client chỉ hiển thị/limit theo cùng config.

### ADR-002 — Report depth là pure helper

Tạo `src/lib/reportDepth.ts` trả về:
- competitorLimit 3/5/10
- recommendationLimit 3/10/all
- showIab / showTechnicalSection / showTechnicalChecks
- showCategoryTable / showQuestionGroupAnalysis
- appendixMode none/summary/full

Mọi component dùng helper này; không hard-code mode rải rác.

### ADR-003 — High selective retry sau base classification

High chạy 50 câu ×1 trước. Sau khi classify, code chọn tối đa 10 câu có tín hiệu bất thường (confidence thấp, bất đồng nền tảng, entity mismatch, thiếu citation) và chạy thêm 2 lần/nền tảng. Retry là xác minh, không phải mẫu độc lập cho mọi câu.

### ADR-004 — Hybrid scoring, không rule-based tuyệt đối

Giữ LLM cho semantic classification; thêm deterministic pre-check cho case rõ ràng (brand absent + no brand URL + no competitor candidate). Không thay toàn bộ bằng regex để tránh false negative.

### ADR-005 — DataForSEO là grounding, không phải substitute

DataForSEO cung cấp factual local profile cho prompt/report; AI collection vẫn cần thiết để đo visibility.

### ADR-006 — Search budget theo mode

Low/Medium: Claude `max_uses: 1`; High: `max_uses: 2`. Cache key phải chứa search budget.

## Solution Challenge

| Phương án | Ưu | Nhược | Quyết định |
|---|---|---|---|
| Giảm mạnh số câu/repeat toàn bộ | Rẻ, nhanh | Mất độ ổn định, Top đối thủ nhiễu | Chỉ Low/Medium; High selective retry |
| Rule-based 100% | Rẻ, deterministic | Bỏ sót semantic, entity mismatch | Hybrid |
| DataForSEO thay AI | Rẻ | Không đo AI visibility | Không chọn |
| Report depth theo mode | Không tăng AI cost | Cần refactor UI/PDF | Chọn |
| High retry toàn bộ 10 câu ngẫu nhiên | Dễ | Lãng phí, không tập trung rủi ro | Retry theo tín hiệu bất thường |

## System Design Gate

- `AuditLevelConfig`: thêm `max_platforms`, `retry_question_count`, `retry_runs`, `report_depth` fields.
- `AuditRunConfig`: thêm optional `retry_question_count`, `retry_runs` để audit cũ vẫn đọc được.
- `reportDepth.ts`: pure, client-safe.
- Pipeline: base collection → base classification → retry selection → retry collection/classification → scoring → translate → synthesis.
- Resume: `recoverResponsesForRun` phải chấp nhận run_index tới `1 + retry_runs`; partial persistence giữ nguyên.
- UI: NewAuditModal limit platform; Overview/PDF/ActionPlan filter theo depth.
- No API breaking changes; new fields optional.

## Bounded Specification

### Mode config

| Mode | Questions | Repeat | Platforms max | Retry Q | Retry runs | Crawl | Responses max (3 AI) |
|---|---:|---:|---:|---:|---:|---:|---:|
| Low | 10 | 1 | 2 mặc định / 3 max | 0 | 0 | 10 | 20–30 |
| Medium | 25 | 1 | 3 | 0 | 0 | 20 | 75 |
| High | 50 | 1 | 3 | 10 | 2 | 30 | 210 |

### Report depth

| Thành phần | Low | Medium | High |
|---|---|---|---|
| Competitors | Top 3 | Top 5 | Top 10 |
| IAB 4P | Ẩn | Hiện | Hiện |
| Technical detail | Ẩn | Hiện | Hiện |
| Category table | Ẩn | Hiện | Hiện |
| Question-group insight | Ẩn | Cơ bản | Chuyên sâu |
| Action plan | 3 | 10 | Tất cả |
| Appendix | Không | Có | Đầy đủ |
| PDF dự kiến | 3–4 | 7–9 | 10–14 |

### Selective retry scoring

Ambiguity score cho mỗi question:
- +3 nếu confidence trung bình < 0.7
- +2 nếu brand mention lệch giữa các nền tảng
- +2 nếu visibility level lệch giữa các nền tảng
- +2 nếu brand mentioned nhưng không có brand URL và không có local signal
- +1 nếu top3 lệch
- +1 nếu category ưu tiên (brand/comparison/buying_advice)
Chọn tối đa 10; nếu thiếu, bổ sung theo category priority.

## Task Breakdown

- [ ] Phase 0: baseline + plan/tracker + protected file review.
- [ ] Phase 1: level config, platform caps/defaults, server normalization, tests.
- [ ] Phase 2: reportDepth helper + UI/PDF mode filtering + tests.
- [ ] Phase 3: High selective retry + resume compatibility + tests.
- [ ] Phase 4: hybrid scoring + search budget + DataForSEO question grounding + synthesis guidance + tests.
- [ ] Phase 5: integration verification, docs/index update, deploy.

## Tests

TDD mode: test pure helpers first; integration via API/Playwright after.

Test contract:
- `auditLevels.test.ts`: counts, max platforms, retry config, report depth mapping.
- `reportDepth.test.ts`: depth matrix for low/medium/high/default.
- `scoring`/`selectRetryQuestions` test: ambiguity selection, cap 10, fallback priority.
- Server normalization test (extract helper) for platform trim/default.
- `buildCollectionQueryPrompt` test: search budget/entity context unaffected.
- `i18n/copy` no regression.

Verification commands:
- `npm run lint`
- `npm test`
- `npm run build`
- `./deploy/deploy-to-server.sh`
- Playwright: create/read pages, PDF export, no pageerror.
- API: `POST /api/audits` with low/medium/high, verify config; optionally run Low integration audit.

## QA Evidence

Pre-execution edge cases:
- Low requested 3 platforms → trim to 2.
- Low only 1 platform available → allow 1, no crash.
- High <10 questions approved → retry min(10, question count).
- Restart during base or retry → resume without duplicates.
- Old audit no `audit_level` → depth Medium.
- Low appendix checkbox hidden/forced false.
- Missing synthesis/scores → report gracefully.

Regression targets:
- 46 existing tests.
- PDF export pagination.
- Audit list/sidebar grouping.
- DataForSEO card.
- Cache/resume.

Evidence gaps:
- High full integration may be cost-prohibitive; use fixture/unit test + one Low/Medium integration; document.

## Selected Agent Cards

- Solution challenger: challenge repeat reduction and DataForSEO substitution.
- System designer: mode config/report depth/pipeline boundaries.
- Senior QA: mode matrix, retry/resume, old data compatibility.
- Reviewer: final diff review.

## Required Evidence

- Test output.
- API config responses for 3 modes.
- Playwright pageerror/PDF page count.
- Tracker with QA/review verdicts.

## Implementation Handoff

Native OpenCode build agent executes phases sequentially; no commit/push unless requested.

## Verification

- AC1–AC12 mapped in tracker.
- Report actual vs expected.

## Report

Final report: changed files, tests, integration evidence, residual risks, next steps.

## Open Questions Or Assumptions

- High selective retry can be adaptive after base classification; no extra LLM cost for selection.
- Low default platforms: ChatGPT + DeepSeek when available; fallback to available.
- Gemini search remains disabled; max 3 platforms paid search.
- Agency pricing/packaging is out of code scope; report labels only.
