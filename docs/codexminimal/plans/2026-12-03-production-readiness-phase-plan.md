# Production Readiness — Phase Plan

- **Spec:** [`docs/codexminimal/idsd/2026-12-03-production-readiness-intent.md`](../idsd/2026-12-03-production-readiness-intent.md)
- **Tracker:** [`docs/codexminimal/trackers/2026-12-03-production-readiness-tracker.md`](../trackers/2026-12-03-production-readiness-tracker.md)
- **Assessment:** [`docs/production-readiness/README.md`](../../production-readiness/README.md)
- **Issue register:** [`docs/production-readiness/02-issue-register.md`](../../production-readiness/02-issue-register.md)
- **Date:** 2026-12-03
- **Status:** Planned
- **Execution workflow:** opencode-build

---

## 0. Mục tiêu & nguyên tắc

### 0.1. Mục tiêu

Đưa GEOSpot từ MVP single-process/JSON-file lên production-ready SaaS cho 20–100 org trong 90 ngày đầu, và sẵn sàng scale 1.000 org trong 6–9 tháng.

### 0.2. Nguyên tắc thực thi

1. **Không rewrite.** Giữ domain/UI; thay lớp data/job/ops.
2. **P0 trước.** Không làm feature mới khi P0-01..P0-10 chưa xong.
3. **Mỗi phase có exit criteria + rollback.**
4. **Mọi thay đổi có test + evidence.**
5. **Không phá invariant** trong `docs/ai/protected-files.md`.
6. **Feature flag** cho thay đổi rủi ro.
7. **Không big-bang migration.**
8. **Đo trước/sau** mỗi tối ưu.

### 0.3. Timeline tổng quan (2–3 engineer)

| Phase | Thời lượng | Có thể song song |
|---|---:|---|
| 0 Baseline | 3–5 ngày | - |
| 1 Data durability | 1–2 tuần | 2 |
| 2 Jobs/cost/reliability | 2–3 tuần | 3 |
| 3 Security | 2–3 tuần | 4 |
| 4 API/frontend | 2 tuần | 5 |
| 5 Observability/testing | 2–3 tuần | 6 |
| 6 Data platform | 3–6 tuần | 7 |
| 7 Product features | 6–10 tuần | 8 |
| 8 Scale/DR | 2–4 tuần | 9 |
| 9 Maintenance | ongoing | - |

**P0 (phase 1–3) mục tiêu 6–8 tuần.** Phase 4–5 chạy song song sau phase 2. Phase 6 có thể bắt đầu sau phase 3 nếu có người riêng.

---

## 1. Phase 0 — Baseline & safety net

**Mục tiêu:** biết hiện trạng, có backup, có flag, có baseline metrics trước khi sửa.

| ID | Task | Files | Acceptance | Effort | Depends |
|---|---|---|---|---|---|
| PR-001 | Baseline metrics: số audit/org, dung lượng JSON, thời gian audit, cost/audit, lỗi 7 ngày | `docs/production-readiness/README.md` | Bảng baseline có số thật | S | - |
| PR-002 | Backup toàn bộ `data/`, `.env` (không commit), certs; restore thử | `deploy/README.md` | Restore pass; ghi thời gian | S | - |
| PR-003 | Chốt Q1–Q8 + ADR-001..008; tạo feature flag config | `docs/production-readiness/README.md` | Decision log có trạng thái Approved | S | - |
| PR-004 | Tạo staging/test data + Keycloak test realm | `deploy/`, `.env.staging` | Staging login + tạo audit Low pass | M | PR-002 |

**Exit criteria:**
- Có baseline metrics + backup restore pass.
- Q1–Q8/ADR được duyệt.
- Staging chạy được (hoặc có kế hoạch cụ thể).

**Verification:** `npm run verify`; restore log; staging smoke.

---

## 2. Phase 1 — Data durability (interim)

**Mục tiêu:** không thể mất data ngay cả khi chưa có Postgres.

| ID | Task | Files | Acceptance | Effort | Depends |
|---|---|---|---|---|---|
| PR-010 | Atomic write (`tmp` + `fsync` + `rename`) + backup `.bak` cho audits/cache | `server/store.ts`, `server/aiCache.ts` | Không còn write trực tiếp; test crash giữa write | M | PR-002 |
| PR-011 | Corrupt file → quarantine `.corrupt-<ts>`, không seed ghi đè | `server/store.ts`, `server/aiCache.ts`, `server/orgStore.ts` | Test corrupt; data gốc giữ nguyên | S | PR-010 |
| PR-012 | Persistence error surfacing + readiness `degraded` + alert | `server/store.ts`, `server/aiCache.ts`, `server.ts` | Disk-full test; health degraded; alert | S | PR-010 |
| PR-013 | `schema_version` + zod validation cho persisted JSON | `server/store.ts`, `server/aiCache.ts`, `server/orgStore.ts` | Invalid file → quarantine; valid passes | M | PR-011 |
| PR-014 | Automated daily backup + offsite + restore test | `deploy/gcp/`, `deploy/README.md` | Backup cron; restore trong 2h | M | PR-002 |
| PR-015 | Soft delete + `audit_logs` (interim JSON/append file) | `server/store.ts`, `server.ts` | Delete → soft; restore; log action | M | PR-013 |

**Exit criteria:**
- Không còn `writeFileSync` trực tiếp lên file live.
- Corrupt/disk-full không mất data, có alert.
- Backup tự động + restore pass.
- Soft delete hoạt động.

**Verification:** unit test corrupt/disk-full; restart test; restore log.

**Rollback:** giữ file `.bak` + feature flag `PERSISTENCE_MODE=legacy`.

---

## 3. Phase 2 — Jobs, cost & reliability

**Mục tiêu:** audit không treo, không đốt tiền, không double-run.

| ID | Task | Files | Acceptance | Effort | Depends |
|---|---|---|---|---|---|
| PR-020 | Timeout/AbortController cho mọi fetch server (AI/Keycloak/OIDC) | `server/aiClients.ts`, `server/keycloakAdmin.ts`, `server/auth.ts` | Không còn fetch không timeout; test mock treo | M | - |
| PR-021 | Job deadline + watchdog + stuck audit detection | `server/store.ts`, `server.ts` | Audit > timeout → failed + alert | M | PR-020 |
| PR-022 | Cancel endpoint + UI nút Dừng đo | `server.ts`, `server/store.ts`, `src/App.tsx`, `src/components/PipelineBanner.tsx` | Cancel ≤ 30s; status cancelled | M | PR-021 |
| PR-023 | Idempotency key cho create/run | `server.ts`, `server/store.ts` | Double-click không tạo 2 audit/job | S | PR-021 |
| PR-024 | Per-org + global concurrency limiter | `server/store.ts` | 10 audit đồng thời không vượt provider | M | PR-021 |
| PR-025 | Usage ledger + quota cơ bản (token/USD, monthly) | `server/aiClients.ts`, `server/store.ts`, `server.ts` | Cost/audit; vượt quota → 402 | M | PR-013 |
| PR-026 | Resume policy: không auto-rebill; chỉ resume nếu cache còn hạn hoặc user xác nhận | `server/store.ts`, `src/components/PipelineBanner.tsx` | Restart không tự gọi lại nếu cache hết | S | PR-021 |

**Exit criteria:**
- Không có audit `collecting` > 30 phút mà không alert.
- Cancel hoạt động end-to-end.
- Double-click không tạo trùng.
- Cost/audit hiển thị; quota chặn.

**Verification:** kill process; restart; cancel; double POST; mock timeout.

**Rollback:** feature flag `JOBS_MODE=legacy`; giữ endpoint cũ.

---

## 4. Phase 3 — Security hardening

**Mục tiêu:** session/role an toàn, SSRF kín, Keycloak admin không public.

| ID | Task | Files | Acceptance | Effort | Depends |
|---|---|---|---|---|---|
| PR-030 | Redis session store + bỏ token phiên khỏi cookie (giới thiệu Redis nhỏ) | `server/auth.ts`, `docker-compose.yml`, `.env.example` | Cookie < 1 KB; không token | M | PR-002 |
| PR-031 | Re-check membership/role/status + `session_version` revoke | `server/auth.ts`, `server/orgStore.ts` | Disable/demote ≤ 60s | M | PR-030 |
| PR-032 | CSRF/Origin + CSP/Permissions-Policy | `server.ts`, `deploy/nginx/geospot.conf` | CSRF test 403; CSP report-only pass | M | PR-030 |
| PR-033 | Keycloak `/admin` restrict + MFA admin | `deploy/nginx/geospot.conf`, Keycloak config | Admin không truy cập từ Internet | S | - |
| PR-034 | SSRF pin DNS + port allowlist + response size cap | `server/urlSecurity.ts`, `server/crawler.ts`, `server/citationResolver.ts` | SSRF bypass qua DNS/port/large file test pass | M | PR-020 |
| PR-035 | Crawler UA riêng + robots + domain rate limit | `server/crawler.ts` | Không giả UA; robots respected; 1 req/s/domain | M | PR-034 |
| PR-036 | Secret manager + rotation + dependency/container scan | `deploy/`, `.github/workflows/` | Key không còn plaintext; scan pass | M | - |

> PR-030 giới thiệu Redis nhỏ (managed/self-host có backup) cho session; Phase 6 mở rộng Redis cho cache/rate limit/queue.

**Exit criteria:**
- Cookie không chứa token; revoke hoạt động.
- `/admin` private; MFA admin.
- SSRF test pass; không OOM.
- Secret manager + scan.

**Verification:** security test matrix trong `04-security-auth-tenancy.md`.

**Rollback:** session dual-read (cookie + Redis) trong 1 release; flag `SESSION_BACKEND`.

---

## 5. Phase 4 — API & frontend performance

**Mục tiêu:** 50 tab không 503; payload nhỏ; UI mượt.

| ID | Task | Files | Acceptance | Effort | Depends |
|---|---|---|---|---|---|
| PR-040 | SSE `/api/audits/:id/events` + frontend fallback | `server.ts`, `src/App.tsx`, `src/lib/api.ts` | 1 tab < 10 req/phút; progress ≤ 3s | M | PR-021 |
| PR-041 | Summary endpoint + pagination + ETag | `server.ts`, `src/lib/api.ts`, components | list 1.000 audit < 500ms; 304 | M | PR-040 |
| PR-042 | Rate limit per user/org + Nginx tuning | `server.ts`, `deploy/nginx/geospot.conf` | 20 tab/IP không 503 | S | PR-040 |
| PR-043 | Lazy PDF + code split | `src/App.tsx`, `src/lib/pdfExport.ts`, `vite.config.ts` | Initial JS < 300 KB gzip | S | - |
| PR-044 | ErrorBoundary + Router + virtualize Evidence/Questions | `src/App.tsx`, `src/components/*` | Không trắng trang; 210 row mượt | M | PR-043 |
| PR-045 | Error format + request ID + OpenAPI | `server.ts`, `docs/` | Error code chuẩn; spec generate | M | PR-040 |
| PR-046 | Job control UX: cancel/retry/progress/ETA | `src/components/PipelineBanner.tsx`, `src/App.tsx` | User cancel/retry được | S | PR-022 |

**Exit criteria:**
- 50 tab SSE không 503.
- Initial bundle < 300 KB gzip.
- ErrorBoundary/router pass.
- OpenAPI có.

**Verification:** k6 50 tab; Lighthouse; axe.

---

## 6. Phase 5 — Observability, testing & CI

**Mục tiêu:** biết hệ thống làm gì; deploy an toàn.

| ID | Task | Files | Acceptance | Effort | Depends |
|---|---|---|---|---|---|
| PR-050 | pino structured log + request ID | `server.ts`, `server/*` | Log JSON có request/audit/job ID | S | - |
| PR-051 | Sentry + OpenTelemetry traces | `server.ts`, `src/main.tsx` | Trace 1 audit đầy đủ | M | PR-050 |
| PR-052 | Prometheus metrics + dashboard + alert | `server.ts`, `deploy/` | 5 alert cốt lõi | M | PR-050 |
| PR-053 | Health/readiness/liveness + graceful shutdown | `server.ts`, `Dockerfile` | Readiness check DB/Redis; SIGTERM sạch | S | PR-050 |
| PR-054 | Integration test (Postgres/Redis testcontainers) | `test/integration/` | Auth/tenancy/job/quota pass | M | PR-030, PR-021 |
| PR-055 | E2E Playwright + smoke | `test/e2e/` | Luồng chính pass | M | PR-040 |
| PR-056 | Staging + migration dry-run + canary/rollback | `.github/workflows/`, `deploy/` | Staging deploy tự động; rollback pass | M | PR-055 |
| PR-057 | strict TS + zod env/request + ESLint/Prettier | `tsconfig.json`, `package.json`, `server/` | `tsc` strict pass; lint pass | M | - |

**Exit criteria:**
- Log/metrics/traces/alert hoạt động.
- Integration/e2e trong CI.
- Staging + smoke + rollback.
- Strict TS/lint pass.

**Verification:** CI green; staging smoke; alert test.

---

## 7. Phase 6 — Data platform migration

**Mục tiêu:** Postgres + Redis + object storage + queue/worker là nền tảng mới.

| ID | Task | Files | Acceptance | Effort | Depends |
|---|---|---|---|---|---|
| PR-060 | Postgres schema + migration tool | `server/infra/db`, `migrations/` | `migrate up/down` pass | L | PR-013 |
| PR-061 | Repository layer + dual-write | `server/repositories/`, `server/store.ts` | Write JSON+PG; đọc JSON; diff 0 | L | PR-060 |
| PR-062 | Backfill + checksum + cutover | `scripts/backfill`, `server/index.ts` | Count khớp; cutover/rollback ≤ 5 phút | L | PR-061 |
| PR-063 | Redis cache/rate limit (mở rộng từ session Redis) | `server/aiCache.ts`, `server/rateLimit.ts` | Cache hit; rate limit | M | PR-030 |
| PR-064 | Object storage raw/PDF | `server/storage.ts`, `server/store.ts` | Raw/PDF lưu object; DB pointer | M | PR-062 |
| PR-065 | Queue worker (BullMQ/pg-boss) + provider queues | `server/jobs/`, `server/workers/` | Job resume/cancel/retry; per-provider limit | L | PR-062 |
| PR-066 | Remove JSON persistence + cleanup | `server/store.ts`, `server/aiCache.ts` | Không còn JSON live; tests pass | M | PR-065 |
| PR-067 | Retention/cleanup jobs | `server/jobs/retention.ts` | Raw/PDF/log cleanup theo policy | S | PR-064 |

**Exit criteria:**
- Postgres là source of truth.
- Queue/worker ổn định; restart resume.
- Object storage hoạt động.
- JSON chỉ còn backup/archive.

**Verification:** backfill 1.000 audit; cutover/rollback; chaos restart; load test.

**Rollback:** `DATA_BACKEND=json`; giữ file gốc 30 ngày.

---

## 8. Phase 7 — Product features for real users

**Mục tiêu:** đủ tính năng để bán cho agency.

| ID | Task | Files | Acceptance | Effort | Depends |
|---|---|---|---|---|---|
| PR-070 | Brand entity + edit identity/competitors + merge domain | `server/brands`, `src/components`, migrations | CRUD/merge/edit pass | L | PR-062 |
| PR-071 | Scheduling + recurring audits | `server/schedules`, worker | Chạy đúng giờ; retry | L | PR-065 |
| PR-072 | Notifications email/Slack/Zalo | `server/notifications` | Alert score drop/audit done | M | PR-071 |
| PR-073 | Server PDF + share link + client portal | `server/reports`, `src/report` | PDF < 2 MB; share/revoke | L | PR-064 |
| PR-074 | White-label branding | `server/branding`, `src/report` | Logo/màu/footer | M | PR-073 |
| PR-075 | RBAC brand-level + invitations + MFA | `server/memberships`, `src/admin` | Brand viewer; invitation; MFA | L | PR-062 |
| PR-076 | Billing/plans/usage UI | `server/billing`, `src/billing` | Plan/quota/invoice | L | PR-025 |
| PR-077 | API keys/webhooks/OpenAPI | `server/api`, `docs/openapi` | Key CRUD; webhook retry | L | PR-062 |
| PR-078 | i18n vi/en + timezone | `src/i18n`, `server/i18n` | Chuyển ngôn ngữ; report locale | M | PR-070 |
| PR-079 | Methodology: question bank + model/prompt version + benchmark + QA/hallucination | `server/questions`, `src/lib/scoring` | Trend so sánh; report version | L | PR-070 |
| PR-080 | Crawler advanced: Playwright/PDF/llms.txt/CWV | `server/crawler` | CSR/PDF check pass | L | PR-034 |

**Exit criteria:**
- Brand/schedule/report share/RBAC/billing hoạt động.
- Report white-label.
- Methodology có version/benchmark.
- i18n.

**Verification:** e2e cho từng feature; UAT với 2–3 khách.

---

## 9. Phase 8 — Scale & DR

**Mục tiêu:** 100–1.000 org, 24/7, có DR.

| ID | Task | Files | Acceptance | Effort | Depends |
|---|---|---|---|---|---|
| PR-081 | 24/7: bỏ VM schedule; maintenance window | `deploy/gcp/` | Uptime 24/7 | S | PR-014 |
| PR-082 | Multi-instance API + LB + session Redis | `docker-compose.yml`, `deploy/` | 2 API; zero-downtime | M | PR-063 |
| PR-083 | Load test + capacity plan | `test/load/`, docs | 50 tab/10 audit pass | M | PR-040 |
| PR-084 | Backup/DR drill + RPO/RTO validation | `deploy/`, docs | Restore ≤ 2h; RPO ≤ 15m | M | PR-014 |
| PR-085 | Cost anomaly alert + budget guard | `server/billing`, ops | Alert + hard stop | S | PR-025 |
| PR-086 | Multi-region/enterprise readiness | docs | Deferred/decision | L | PR-083 |

**Exit criteria:**
- 24/7; 99.5% uptime.
- 2 API + worker; zero-downtime.
- DR drill pass.
- Cost guard.

---

## 10. Phase 9 — Maintenance & handover

**Mục tiêu:** hệ thống tự vận hành, team mới tiếp nhận được.

| ID | Task | Files | Acceptance | Effort | Depends |
|---|---|---|---|---|---|
| PR-090 | SLO/error budget + on-call | docs/ops | SLO dashboard; rotation | M | PR-052 |
| PR-091 | 10 runbooks | `docs/ops/runbooks` | Có runbook + drill | M | PR-052 |
| PR-092 | ADR + architecture docs | `docs/adr`, docs | 8 ADR | M | - |
| PR-093 | Patch cadence/dependency policy | docs/ops | Lịch + owner | S | PR-036 |
| PR-094 | Data lifecycle/compliance/DPA | docs/legal | Policy + deletion flow | M | PR-067 |
| PR-095 | Module refactor + code quality | `server/`, `src/` | File < 500 dòng; test pass | L | PR-054 |
| PR-096 | Docs/index sync + repo hygiene | `docs/ai`, repo | Index đúng; bỏ legacy | S | all |

**Exit criteria:**
- SLO/on-call/runbook.
- ADR/docs.
- Refactor xong.
- Docs sync.

---

## 11. Dependency graph

```text
Phase 0
  └── Phase 1 (data durability)
        ├── Phase 2 (jobs/cost)
        │     ├── Phase 3 (security)
        │     ├── Phase 4 (API/frontend)
        │     └── Phase 5 (observability/testing)
        └── Phase 6 (Postgres/Redis/queue)
              ├── Phase 7 (product)
              └── Phase 8 (scale/DR)
                    └── Phase 9 (maintenance)
```

- Phase 3 và 4 có thể song song sau Phase 2.
- Phase 5 nên bắt đầu sớm, không đợi Phase 6.
- Phase 6 có thể bắt đầu sau Phase 1 nếu có người riêng, nhưng ưu tiên Phase 2 trước.

---

## 12. Definition of Done (phase-level)

Một phase chỉ được mark `DONE` khi:

1. Tất cả task P0/P1 trong phase `DONE` hoặc `DEFERRED` có lý do.
2. Acceptance criteria pass.
3. `npm run verify` pass.
4. Integration/e2e liên quan pass.
5. Docs/ADR cập nhật.
6. Tracker có evidence.
7. Rollback đã test (nếu rủi ro).
8. Không có P0 mới.

---

## 13. Rủi ro & biện pháp

| Rủi ro | Phase | Biện pháp |
|---|---|---|
| Migration mất data | 6 | Dual-write + checksum + backup + rollback |
| Refactor hỏng scoring | 9 | Golden test; không đổi behavior |
| Provider limit | 2/6 | Queue + rate limit + circuit breaker |
| Cost tăng | 2/7 | Quota + ledger + alert |
| Team thiếu người | all | Ưu tiên P0; defer P2; phase gate |
| Downtime deploy | 8 | 2 instance + canary |
| Keycloak outage | 3 | Runbook + backup |
| Security incident | 3 | Revoke/rotate/runbook |

---

## 14. Change control

- Thay đổi scope: cập nhật intent + plan + tracker, ghi lý do.
- Thay đổi thứ tự phase: chỉ khi có lý do kỹ thuật, ghi decision log.
- Task mới: thêm ID `PR-xxx`, estimate, acceptance; không xóa task cũ.
- Task bỏ: `CANCELLED` + lý do; không xóa row.

---

## 15. Kết luận

Plan này ưu tiên **an toàn dữ liệu → job reliability → security → performance → observability → data platform → product → scale**. Nếu chỉ làm được 6 tuần, hãy làm Phase 0–3; nếu có 90 ngày, làm đến Phase 5; nếu có 6 tháng, làm đến Phase 8.
