# Intent — Infra Cost Hotfix (không đụng Gemini key)

- **Ngày:** 2026-11-30
- **Topic:** infra-cost-hotfix
- **Stage:** approved → implementing (user chọn Full infra, Gemini key để sau)

## Intent contract

Giảm tốc độ đốt quota Claude + GPT của pipeline GEO Audit bằng các thay đổi hạ tầng thuần túy
(retry, web_search budget, platform cap, cache, quan sát chi phí), không đổi Gemini key,
không đổi thang điểm/scoring contract, không migration schema `AuditRun`.

## Non-goals

- Không thêm Gemini key, không đổi provider mặc định.
- Không đổi công thức điểm (`src/lib/scoring.ts` giữ nguyên).
- Không migration `data/audits.json` (chỉ thêm field tính toán ở response API, không persist).
- Không block cứng audit đắt tiền (chỉ estimate + cảnh báo, tránh vỡ UI/flow hiện tại).

## Bounded specification

1. **Abort nhanh khi quota/auth:** `withRetry` không retry lỗi quota (429/RESOURCE_EXHAUSTED/quota)
   và lỗi auth (401/403) — fail 1 lần duy nhất, không trả tiền search lần 2.
2. **Khóa web_search:** OpenAI collect bỏ `web_search_preview` (3→2 tool config);
   Claude collect `maxTokens 3000→2000`, `maxContinuations` theo budget (Low/Med=1, High=2),
   1 tool version chính + fallback 400 duy nhất (giữ logic hiện tại, chỉ giảm turns).
3. **JSON fallback rẻ hơn:** Claude fallback `maxTokens 7000→4000`.
4. **Low hard-cap 2 AI:** `low.max_platforms 3→2` (khớp default 2 AI + mô tả level).
5. **Cache:** `MAX_ENTRIES 500→2000`/bucket để nhiều audit liên tiếp không tự evict trong 24h.
6. **Quan sát chi phí:** `POST /api/audits` và `POST /:id/run` trả `cost_estimate`;
   `GET /api/audits` mỗi item thêm `spend` (tokens_in/out, success/failed, by_platform).
   Pipeline cuối ghi tên platform fail 100% vào `progress_message` khi `partial`.

## Acceptance criteria

- [ ] `npm run lint` pass, `npm test` pass (đã cập nhật `auditLevels.test.ts`).
- [ ] `npm run build` pass.
- [ ] Lỗi quota/auth chỉ gây đúng 1 paid call (đọc code `withRetry`).
- [ ] Audit Low xin 3 AI bị trim còn 2 (test).
- [ ] Response `POST /api/audits` có `cost_estimate`; list có `spend`.
- [ ] Không sửa `src/lib/scoring.ts`, `src/types/audit.ts`, `server/store.ts` orchestration chính
      ngoài `progress_message` (được phép vì là text hiển thị).

## Protected-file / risk concerns

- `server/aiClients.ts` (integration): retry/pacing/fallback — chỉ thu hẹp, không đổi chữ ký hàm.
- `server/store.ts` (critical): chỉ thêm text `progress_message`, không đổi transition/persist.
- `server.ts` (integration): thêm field cộng thêm vào JSON response (tương thích UI cũ).
- `src/lib/auditLevels.ts`: đổi 1 hằng số Low cap; cập nhật test tương ứng.
- Rủi ro chính: giảm turns/model-fallback có thể tăng fail rate lẻ khi tool version cũ bị
  Anthropic/OpenAI tắt — giảm thiểu bằng fallback 400 đã giữ lại + cache/resume.
