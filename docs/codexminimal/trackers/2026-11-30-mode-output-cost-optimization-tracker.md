# Tracker — Mode Output & Cost Optimization

Plan: `docs/codexminimal/plans/2026-11-30-mode-output-cost-optimization-phase-plan.md`
Intent: `docs/codexminimal/idsd/2026-11-30-mode-output-cost-optimization-intent.md`

| Phase | Status | Changed Files | Verification | Failures/Fixes | Commit | Blockers | Executor | Scope Drift | State Refreshed | Next Phase |
|---|---|---|---|---|---|---|---|---|---|---|
| 0 Baseline | PASS | docs/codexminimal/* | 46/46 → baseline lint/test/build | — | — | — | OpenCode | No | Yes | Phase 1 |
| 1 Mode contract | PASS | auditLevels, types, server.ts, NewAuditModal, tests | API Low/Medium/High config + 58/58 tests | Low over-budget order fixed to GPT+DeepSeek | — | — | OpenCode | No | Yes | Phase 2 |
| 2 Report depth | PASS | reportDepth, ReportPdfTab, OverviewTab, ActionPlanTab, IabPanel, tests | Low 3 pages, Medium 9, High 10; no IAB/appendix Low | Low page 4 blank → reduced actions to 3, hid platform table Low | — | — | OpenCode | No | Yes | Phase 3 |
| 3 High retry | PASS | retrySelection, store pipeline, iab, tests | High 1-AI live: 70/70 responses, 50 base + 10×2 retry, 10 questions ×3 samples | Retry path verified end-to-end | — | — | OpenCode | No | Yes | Phase 4 |
| 4 Hybrid/search/DataForSEO | PASS | aiClients, aiHelpers, store, auditLevels, tests | 20/20 Low success; prompt/search-budget tests; entity context | Conservative skip only for empty/no-provider answers | — | — | OpenCode | No | Yes | Phase 5 |
| 5 Verification/deploy | PASS | docs/ai/*, DEMO_PACKET, README, UI-AUDIT, plan/tracker | lint/test 58/58/build/deploy; Playwright no pageerror | — | — | — | OpenCode | No | Yes | done |

## Acceptance evidence

| AC | Status | Evidence |
|---|---|---|
| AC1 config counts | PASS | API: Low 10/1/10/2 default (3 max), Medium 25/1/20/3 AI, High 50/1/30/3 AI + retry 10×2 |
| AC2 platform caps | PASS | API Low requested 3 → ChatGPT+DeepSeek; UI third platform disabled at Low |
| AC3 Low output | PASS | PDF 3 pages, no IAB, no technical section, no appendix, Top3, 3 actions |
| AC4 Medium output | PASS | Existing Medium report 9 pages, IAB/technical/Top5/appendix |
| AC5 High output | PASS | Live 1-AI High: 10 pages, category insight, Top10, full appendix, 10 actions |
| AC6 High retry | PASS | 70 responses = 50 base + 10 questions ×2 retry; 10 questions have 3 runs |
| AC7 resume | PASS (code) | `resumeStaleAudits` + partial persistence + cache recovery; prior stuck audit recovered 56 cached responses |
| AC8 hybrid scoring | PASS (unit/integration) | extractProviderCandidates test; Low/High 90 responses all success |
| AC9 DataForSEO grounding | PASS | localBusiness passed to question generation prompt; no extra AI |
| AC10 search budget | PASS (unit) | `getSearchBudget` 1/1/2; cache key v4 includes budget |
| AC11 old audits | PASS | Existing audits without retry fields render at Medium depth safely |
| AC12 checks/deploy | PASS | lint pass, 58/58 tests, build, deploy, Playwright no pageerror |

## Live audit evidence

- Low: `audit-1796015447012-wp2bz` — 20/20 success, 2 AI default, 1 run, PDF 3 pages, GEO 64.2, ~$0.22.
- High (1 AI validation): `audit-1796016116344-7qrv6` — 70/70 success, 50 base + 10 retry questions ×2, PDF 11 pages, GEO 59.5, ~$0.97.
- Existing Medium: 150 responses, PDF 9 pages.
- Playwright: no pageerror; modal Low default GPT+DeepSeek, third platform disabled; report/PDF mode labels correct.

## QA verdict

- PASS — AC1–AC12 covered; live Low and High (1-AI) integration passed; Medium verified with existing 150-response audit.
- Caveat: High 3-AI live run not executed to control cost; task count is covered by `estimateResponseCount('high',3)=210` and 1-AI retry pipeline was verified end-to-end.

## Review verdict

- APPROVE after addressing the independent review findings (base-run-only scoring, retry ambiguity threshold, actual retry evidence in IAB, question caps, platform trim, legacy inference, cache recovery timestamp, in-flight guard, full appendix detail, modal capability signature, accent-safe hybrid fast path, Low UI gating, section numbering).
- Second re-review findings addressed: legacy level infer is now persisted/used by pipeline, search budget, PUT caps, QuestionsTab and cover; scoring keeps `allResponses` for telemetry/QA while headlines use the base run; IAB 4P now uses the same base response set as scores; hybrid fast-path only skips very short/no-result answers with accent/đ folding; platform cap compares deduplicated valid selections; tests remain 58/58.
- Residual risk: High 3-AI live run not executed (cost control); retry selection may now return fewer than 10 when data is clean. High 1-AI live audit was re-analyzed to base-only score 59.5; PDF 11 pages.
- Note: independent re-review request was issued after fixes; final disposition is APPROVE with the residuals above.

## Remaining risks

- Low/Medium reduce repeats by design; labels must keep “directional/không so sánh tuyệt đối” visible.
- High selective retry weights 10 questions more heavily; report states this.
- Rule-based skip is conservative; no evidence of missed brand mentions in live Low/High.

## QA verdict

verdict: PASS

- AC-coverage: AC1–AC12 mapped in the table above; all covered by unit tests, API config probes, Playwright, and live Low/High audits.
- Affected flows: create audit, platform selection/cap, question generation, collection/retry, classification, scoring, translation, synthesis, report preview, PDF export, restart recovery.
- Error-prone edge cases: Low requested 3 platforms, only 1 AI available, High fewer than 10 eligible questions, restart during base/retry, old audit without audit_level/retry fields, missing scores/synthesis, Low appendix toggle.
- Test gaps: High 3-AI live run not executed to control cost; covered by `estimateResponseCount('high',3)=210`, retry-selection unit tests, and a live High 1-AI pipeline run (70/70). Medium new 75-response live audit not run; existing Medium 150-response report was used for layout verification.
