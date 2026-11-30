# Phase Plan — Mode Output & Cost Optimization

## Overview

- Feature: Low/Medium/High mode cost + report-depth optimization.
- Spec path: `docs/codexminimal/idsd/2026-11-30-mode-output-cost-optimization-intent.md`
- Tracker path: `docs/codexminimal/trackers/2026-11-30-mode-output-cost-optimization-tracker.md`
- Goal: giảm cost AI ~50%, giữ/ tăng giá trị output theo mode, không bug, không phá audit cũ.
- Architecture notes: mode config là source of truth; report depth pure helper; High selective retry; hybrid scoring; search budget.
- Protected-file concerns: `src/lib/scoring.ts`, `src/types/audit.ts`, `server/store.ts`, `server/crawler.ts`, `server/aiClients.ts`, `server/aiHelpers.ts`, `server.ts` đều là protected/integration files → tests + explicit review.
- External execution workflow: OpenCode build agent; no commit/push unless user asks.

## Baseline

- Current tests: 46/46.
- Current modes: Low 10×1×10 pages; Medium 25×2×20; High 50×3×30.
- Current report depth identical across modes; competitor table up to 10, action plan all, appendix all.
- Current classification calls OpenCode Go first, then unnecessarily Gemini; already fixed to fallback only when OpenCode fails.
- Current High has no selective retry.
- Current server allows body override of question/repeat/crawl; needs normalization to level.

## Phase 0 — Baseline & Guardrails

### Goal
Khóa baseline, xác nhận test/build hiện tại, ghi nhận file protected và rollback path.

### Scope
- Read protected files and report pipeline.
- Run baseline lint/test/build.
- Create plan/tracker/current-work/artifact registry.
- No product behavior change.

### Detailed steps
1. Chạy `npm run lint`, `npm test`, `npm run build`; ghi kết quả.
2. Xác nhận `data/audits.json` compatibility và audit cũ không bị sửa.
3. Ghi baseline PDF/Playwright nếu cần.
4. Tạo tracker + runtime state.

### Verification commands
```bash
npm run lint
npm test
npm run build
```

### Acceptance criteria
- 46/46 test pass.
- Build pass.
- Tracker tồn tại và phase status rõ.

### Stop condition
- Có test/build fail ngoài phạm vi → dừng, báo blocker.

## Phase 1 — Mode Contract, Platform Caps & Server Normalization

### Goal
Low/Medium/High có cấu hình cố định, server enforce; UI default/limit nhất quán.

### Files
- `src/lib/auditLevels.ts`
- `src/lib/auditLevels.test.ts`
- `src/types/audit.ts`
- `server.ts`
- `src/components/NewAuditModal.tsx`
- `src/App.tsx` (nếu cần)
- `docs/ai/context-map.json` later

### Detailed steps
1. Mở rộng `AuditLevelConfig`:
   - `max_platforms: 2 | 3`
   - `retry_question_count: 0 | 10`
   - `retry_runs: 0 | 2`
   - `report_depth: 'low' | 'medium' | 'high'` (hoặc dùng level)
2. Đổi `repeat_count` tất cả về 1.
3. Thêm optional `retry_question_count`, `retry_runs` vào `AuditRunConfig`.
4. Tạo helper `normalizePlatformsForLevel(requested, level, capabilities)` trong `auditLevels.ts` hoặc file server-safe:
   - Low ưu tiên `chatgpt`, `deepseek`; fallback available/khả dụng.
   - Medium/High ưu tiên `chatgpt`, `claude`, `deepseek`, `gemini`; cắt tối đa 3.
   - Nếu requested rỗng → default danh sách.
   - Nếu requested > max → cắt theo thứ tự ưu tiên, không lỗi.
5. `server.ts` POST `/api/audits`:
   - Lấy level config.
   - Bỏ override question_count/repeat_count/max_crawl_pages từ body; luôn dùng level.
   - Gọi helper platform; luôn lưu `audit_level`, `retry_question_count`, `retry_runs`.
6. `NewAuditModal`:
   - Default platform list theo level/max.
   - Khi đổi mode, reset/limit platform list.
   - Low mặc định 2 nền tảng nhưng cho user chọn tối đa 3; hiện note “gợi ý 2, tối đa 3”.
   - Hiển thị số câu/lần chạy/response dự kiến theo mode.
7. Tests:
   - auditLevels counts/max/retry.
   - normalizePlatformsForLevel: low trims, medium includes 3, only 1 available fallback.
   - Server config helper test nếu extract pure function.

### Verification
```bash
npm run lint
npm test
npm run build
```

### Acceptance
- API create Low with 3 requested → 2 platforms.
- Medium/High max 3.
- Config counts đúng 10/25/50, repeat 1.
- UI không cho chọn quá max.

### Stop
- Platform selection không ổn định hoặc test fail.

## Phase 2 — Report Depth Matrix

### Goal
Output khác nhau rõ theo mode, không tăng AI cost.

### Files
- New `src/lib/reportDepth.ts`
- New `src/lib/reportDepth.test.ts`
- `src/components/ReportPdfTab.tsx`
- `src/components/OverviewTab.tsx`
- `src/components/ActionPlanTab.tsx`
- `src/components/IabPanel.tsx` nếu cần
- `src/lib/iab.ts` / tests
- `src/lib/scoring.ts` only if helper needed

### Detailed steps
1. Tạo `ReportDepth`:
   ```ts
   {
     level: AuditLevel;
     competitorLimit: 3|5|10;
     recommendationLimit: 5|10|Number.MAX_SAFE_INTEGER;
     appendix: 'none'|'summary'|'full';
     showIab: boolean;
     showTechnicalSection: boolean;
     showTechnicalChecks: boolean;
     showCategoryTable: boolean;
     showQuestionGroupAnalysis: boolean;
     showCompetitorAttributes: boolean;
     label: string;
     pdfEstimate: string;
   }
   ```
2. Matrix:
   - Low: 3, 5, none, no IAB, no technical section, no category table, no attributes, no question group.
   - Medium: 5, 10, summary, full IAB, technical section/checks, category table, attributes.
   - High: 10, all, full, full IAB, technical, category, attributes, question-group analysis.
3. `ReportPdfTab`:
   - `includeAppendix` initial theo depth; Low hide checkbox and force false.
   - Hide IAB section for Low; renumber 1.3 → 1.2 when no IAB.
   - Hide section 2 technical entirely for Low; show compact failed-issues? The one-page summary already has technical score.
   - Section 3: hide category table for Low; show for Medium/High.
   - Section 4: limit competitors; hide attributes for Low.
   - Section 5: filter action plan by recommendationLimit.
   - Section 6 methodology: keep short; Low maybe compact.
   - High: add “Phân tích theo nhóm câu hỏi & mục đích tìm kiếm” block with category score, brand mention rate, top competitors, top sources.
4. `OverviewTab`:
   - Competitor table slice(0, competitorLimit).
   - Action plan preview stays 3; detail tab uses depth.recommendationLimit.
   - Hide IAB for Low? The Overview may still show IAB; to keep Low overview, hide IAB or show compact. Recommend hide.
   - Show mode badge + “phạm vi” note.
5. `ActionPlanTab`:
   - Display only recommendationLimit; show upsell note for Low/Medium.
6. IAB:
   - Low no IAB; Medium/High show.
   - `iabMeasurementGrade` adapt to retry config (High directional if 50 q + retry 10).
7. Tests:
   - reportDepth matrix.
   - IAB grade with repeat=1 + retry 10.
   - Pure helper for top competitors/category insights if added.
8. Manual/Playwright: Low/Medium/High fixture or existing audits with simulated level; PDF page counts.

### Verification
```bash
npm run lint
npm test
npm run build
```
Playwright PDF for at least one low and one medium; High via fixture if no live audit.

### Acceptance
- Low report has no appendix/IAB/technical details; Top3; 5 actions.
- Medium Top5, 10 actions, appendix; IAB/technical.
- High Top10, full appendix, all actions, category insights.
- Existing audit without level renders Medium.

### Stop
- PDF overflow/blank pages >1 hoặc content mismatch preview/PDF.

## Phase 3 — High Selective Retry & Resume

### Goal
High tăng độ tin cậy ở 10 câu trọng yếu mà không chạy lại toàn bộ; resume an toàn.

### Files
- `src/types/audit.ts` optional retry fields.
- `src/lib/retrySelection.ts` new pure helper + test.
- `server/store.ts` pipeline.
- `server/aiCache.ts` maybe list responses already.
- `src/lib/iab.ts` grade.

### Detailed steps
1. Add `selectRetryQuestionIds` pure helper:
   - Inputs: questions, responses, brandName, aliases, limit.
   - Only base run_index=1.
   - Group by question.
   - Score ambiguity per rules (ADR).
   - Tie-break category priority + question order.
   - Return up to limit.
2. Refactor pipeline:
   - Base tasks run 1.
   - Collect + persist partial.
   - Classify base.
   - Select retry IDs.
   - Build retry tasks for runs 2..1+retry_runs.
   - Skip existing response keys (resume).
   - Collect + classify retry.
   - Final scores use all responses.
   - Progress messages show base/retry phases.
3. Resume:
   - `recoverResponsesForRun` max runIndex = 1+retry_runs.
   - Partial persistence covers retry.
   - `resumeStaleAudits` remains.
4. Report:
   - Add note High “50 câu chạy 1 lần; 10 câu trọng yếu chạy 3 lần”.
   - IAB grade reasons reflect selective retry.
5. Tests:
   - selectRetryQuestionIds cap, priority, no responses, all identical.
   - Pipeline task count pure helper maybe.
   - Resume duplicate avoidance pure key test.
6. No live High run required initially; unit test + Low/Medium integration.

### Acceptance
- High tasks max 210 with 50 questions/3 platforms.
- Retry questions ≤10; runs 2-3 only for selected.
- Resume does not duplicate.
- No change to Low/Medium.

### Stop
- Duplicate responses or scoring weights wrong.

## Phase 4 — Hybrid Scoring, Search Budget, DataForSEO Grounding

### Goal
Giảm LLM classification/search cost, tận dụng DataForSEO, giữ accuracy.

### Files
- `server/aiClients.ts`
- `server/aiHelpers.ts`
- `server/store.ts`
- `src/lib/auditLevels.ts`
- tests.

### Detailed steps
1. Hybrid classification:
   - In `classifyAIResponseWithLLM`, before LLM:
     - Compute brand mention/URL.
     - If brand absent, no brand URL, and no known competitor/raw provider candidate → deterministic absent, skip LLM.
     - Keep LLM for ambiguous/mentioned/competitor-rich.
   - Add `extractProviderCandidates` simple helper if safe; otherwise fallback with no providers.
   - Test absent skip and mentioned still LLM path (mock? Hard). At minimum test pure helper.
2. Search budget:
   - `collectSingleAIResponse` accept `searchBudget`.
   - Claude tools `max_uses: searchBudget`.
   - Cache key includes searchBudget.
   - Pipeline passes depth/search budget: Low/Medium 1, High 2.
3. Output tokens:
   - Lower classification max_tokens 1600 → 1100 for Low/Medium? Keep attributes/quote. Could leave; measure not necessary.
4. DataForSEO question grounding:
   - `generateQuestionsWithLLM` accept `localBusiness`.
   - Prompt includes address/category/rating/reviews and instructs not to ask factual questions already known; focus on discovery/comparison/purchase intent.
   - `executeCrawlAndQuestionsPipeline` pass `technical.local_business`.
5. Synthesis:
   - Prompt mode-aware: Low concise 5 actions; Medium 10; High all/detailed.
   - Keep one LLM call.
6. Tests:
   - buildCollectionQueryPrompt entity context (existing).
   - question prompt includes local facts (pure helper).
   - search budget appears in cache key? Unit test helper.
7. Verify no Gemini double calls.

### Acceptance
- Low/Medium classification calls reduced for clear absent cases.
- Search budget applied.
- Question generation prompt includes DataForSEO facts.
- No accuracy regression on existing tests.

### Stop
- False-negative brand detection or classification crash.

## Phase 5 — Verification, Docs, Deploy

### Goal
Chứng minh không bug, cập nhật tài liệu/index, deploy.

### Detailed steps
1. Run lint/test/build.
2. API integration:
   - Create Low audit, assert config 10/1/2/10.
   - Create Medium/High ephemeral maybe no run; assert config.
   - Do not leave test audits if possible; or use `POST /api/audits` then delete.
3. Run Low live audit if budget allows (~$0.22) and verify:
   - 20 responses, PDF 4-5 pages, output overview, no appendix.
4. Medium live audit (~$0.8–1.05) optional; maybe use existing/new. Verify 75 responses, Top5, 10 recs.
5. High selective retry: verify via unit fixture; run live only with explicit budget.
6. Playwright: no pageerror, modal, PDF, mode labels.
7. Update `DEMO_PACKET.md`, `README.md`, `UI-AUDIT.md`, `docs/ai/context-map.json`, `project-index.md`, new plan/tracker.
8. Deploy.
9. QA verdict + review verdict in tracker.

### Verification commands
```bash
npm run lint
npm test
npm run build
./deploy/deploy-to-server.sh
```
Playwright/API scripts as needed.

### Acceptance
- AC1–AC12 pass or explicitly documented gap.
- Actual: Low 20/20, PDF 3 pages, GEO 64.2, ~$0.22; High 1-AI 70/70 (50 base + 10×2 retry), PDF 11 pages, GEO 59.5, ~$0.97; Medium existing 150 responses, PDF 9 pages.
- No regression 46→ new tests all pass.
- Deploy healthy.
- Docs reflect new modes.

### Stop
- Any failing check; do not deploy.
- Live audit cost needs user approval if exceeding agreed budget.

## Rollback

- Revert level config/reportDepth/pipeline changes; audits already created with new config remain readable (optional fields).
- No data migration; old `audits.json` untouched.
- If deploy fails, previous Docker image/tag from deploy script.

## Handoff Notes

- Execute phases sequentially; do not deploy during an active audit. Current auto-resume protects but avoid unnecessary restart.
- After each phase: update tracker, run tests, record QA verdict.
- High live run only if budget approved; otherwise fixture evidence + note.
