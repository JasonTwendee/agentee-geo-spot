# Production Readiness — Tracker

- **Plan:** [`docs/codexminimal/plans/2026-12-03-production-readiness-phase-plan.md`](../plans/2026-12-03-production-readiness-phase-plan.md)
- **Spec:** [`docs/codexminimal/idsd/2026-12-03-production-readiness-intent.md`](../idsd/2026-12-03-production-readiness-intent.md)
- **Assessment:** [`docs/production-readiness/README.md`](../../production-readiness/README.md)
- **Issue register:** [`docs/production-readiness/02-issue-register.md`](../../production-readiness/02-issue-register.md)
- **Last updated:** 2026-12-03

---

## 0. Cách cập nhật tracker

1. Mỗi task chỉ có một dòng; không xóa row.
2. Đổi `Status` theo legend; ghi `Evidence` khi `DONE`.
3. Nếu `BLOCKED`, ghi blocker + người cần gỡ.
4. Cập nhật `Last updated` mỗi tuần.
5. Phase gate: chỉ chuyển phase khi tất cả task P0/P1 `DONE` hoặc `DEFERRED` có lý do.
6. Không mark `DONE` nếu chưa có test/evidence.

### Status legend

| Status | Ý nghĩa |
|---|---|
| `TODO` | Chưa bắt đầu |
| `IN_PROGRESS` | Đang làm |
| `BLOCKED` | Bị chặn |
| `DONE` | Xong + evidence |
| `DEFERRED` | Chủ động hoãn |
| `CANCELLED` | Không cần nữa |

---

## 1. Tổng quan

| Phase | Tên | Tasks | Done | In progress | Blocked | Status |
|---|---|---:|---:|---:|---:|---|
| Pre | Assessment | 1 | 1 | 0 | 0 | DONE |
| 0 | Baseline & safety net | 4 | 0 | 0 | 0 | TODO |
| 1 | Data durability | 6 | 0 | 0 | 0 | TODO |
| 2 | Jobs/cost/reliability | 7 | 0 | 0 | 0 | TODO |
| 3 | Security | 7 | 0 | 0 | 0 | TODO |
| 4 | API/frontend | 7 | 0 | 0 | 0 | TODO |
| 5 | Observability/testing | 8 | 0 | 0 | 0 | TODO |
| 6 | Data platform | 8 | 0 | 0 | 0 | TODO |
| 7 | Product features | 11 | 0 | 0 | 0 | TODO |
| 8 | Scale/DR | 6 | 0 | 0 | 0 | TODO |
| 9 | Maintenance | 7 | 0 | 0 | 0 | TODO |
| **Tổng** | | **72** | **1** | **0** | **0** | |

---

## 2. Pre-phase — Assessment

| ID | Task | Status | Owner | Estimate | Started | Finished | Evidence | Notes |
|---|---|---|---|---|---|---|---|---|
| PR-000 | Assessment + issue register + plan/tracker | DONE | AI | - | 2026-12-03 | 2026-12-03 | `docs/production-readiness/`; lint pass; 74/74 tests; build pass | Read-only; chưa sửa code |

---

## 3. Phase 0 — Baseline & safety net

| ID | Task | Status | Owner | Estimate | Started | Finished | Evidence | Notes |
|---|---|---|---|---|---|---|---|---|
| PR-001 | Baseline metrics: audit/org, JSON size, audit duration, cost, lỗi 7 ngày | TODO | - | S | - | - | - | Cần số thật từ production |
| PR-002 | Backup `data/`, `.env`, certs; restore thử | TODO | - | S | - | - | - | Không commit secret |
| PR-003 | Chốt Q1–Q8 + ADR-001..008; feature flag config | TODO | - | S | - | - | - | Cần founder/tech lead |
| PR-004 | Staging + Keycloak test realm + test data | TODO | - | M | - | - | - | Không dùng key production |

**Phase gate 0:**
- [ ] Baseline metrics có số thật.
- [ ] Backup/restore pass.
- [ ] Q1–Q8/ADR approved.
- [ ] Staging smoke pass.

---

## 4. Phase 1 — Data durability (interim)

| ID | Task | Status | Owner | Estimate | Started | Finished | Evidence | Notes |
|---|---|---|---|---|---|---|---|---|
| PR-010 | Atomic write + backup `.bak` cho audits/cache | TODO | - | M | - | - | - | `tmp` + `fsync` + `rename` |
| PR-011 | Corrupt file quarantine; không seed ghi đè | TODO | - | S | - | - | - | Test corrupt |
| PR-012 | Persistence error surfacing + readiness + alert | TODO | - | S | - | - | - | Disk-full test |
| PR-013 | `schema_version` + zod validation persisted JSON | TODO | - | M | - | - | - | Audit/cache/org |
| PR-014 | Automated daily backup + offsite + restore test | TODO | - | M | - | - | - | RPO/RTO baseline |
| PR-015 | Soft delete + `audit_logs` interim | TODO | - | M | - | - | - | Restore 30 ngày |

**Phase gate 1:**
- [ ] Không còn `writeFileSync` trực tiếp lên live file.
- [ ] Corrupt/disk-full không mất data; alert.
- [ ] Backup tự động + restore pass.
- [ ] Soft delete/restore pass.
- [ ] `npm run verify` pass.

---

## 5. Phase 2 — Jobs, cost & reliability

| ID | Task | Status | Owner | Estimate | Started | Finished | Evidence | Notes |
|---|---|---|---|---|---|---|---|---|
| PR-020 | Timeout/AbortController cho mọi fetch | TODO | - | M | - | - | - | AI/Keycloak/OIDC |
| PR-021 | Job deadline + watchdog + stuck audit | TODO | - | M | - | - | - | Alert > 30 phút |
| PR-022 | Cancel endpoint + UI | TODO | - | M | - | - | - | ≤ 30s |
| PR-023 | Idempotency key create/run | TODO | - | S | - | - | - | Double-click |
| PR-024 | Per-org + global concurrency | TODO | - | M | - | - | - | 10 audit test |
| PR-025 | Usage ledger + quota cơ bản | TODO | - | M | - | - | - | Cost/audit; 402 |
| PR-026 | Resume policy không auto-rebill | TODO | - | S | - | - | - | Cache còn hạn |

**Phase gate 2:**
- [ ] Không audit treo > 30 phút.
- [ ] Cancel/retry/idempotency pass.
- [ ] Cost/audit + quota pass.
- [ ] Restart resume không double-charge.

---

## 6. Phase 3 — Security hardening

| ID | Task | Status | Owner | Estimate | Started | Finished | Evidence | Notes |
|---|---|---|---|---|---|---|---|---|
| PR-030 | Redis session store + bỏ token phiên | TODO | - | M | - | - | - | Introduce Redis nhỏ; Phase 6 mở rộng |
| PR-031 | Re-check membership/role/status + revoke | TODO | - | M | - | - | - | ≤ 60s |
| PR-032 | CSRF/Origin + CSP/Permissions-Policy | TODO | - | M | - | - | - | Report-only trước |
| PR-033 | Keycloak `/admin` restrict + MFA | TODO | - | S | - | - | - | IP/VPN allowlist |
| PR-034 | SSRF pin DNS + port allowlist + size cap | TODO | - | M | - | - | - | Test rebinding |
| PR-035 | Crawler UA/robots/domain rate limit | TODO | - | M | - | - | - | Không giả UA |
| PR-036 | Secret manager + rotation + supply chain scan | TODO | - | M | - | - | - | Trivy/npm audit |

**Phase gate 3:**
- [ ] Security test matrix pass.
- [ ] `/admin` private.
- [ ] SSRF test pass.
- [ ] Secrets managed.
- [ ] Không P0 security mới.

---

## 7. Phase 4 — API & frontend performance

| ID | Task | Status | Owner | Estimate | Started | Finished | Evidence | Notes |
|---|---|---|---|---|---|---|---|---|
| PR-040 | SSE `/api/audits/:id/events` + fallback | TODO | - | M | - | - | - | < 10 req/phút/tab |
| PR-041 | Summary + pagination + ETag | TODO | - | M | - | - | - | 1.000 audit < 500ms |
| PR-042 | Rate limit per user/org + Nginx tuning | TODO | - | S | - | - | - | 20 tab/IP |
| PR-043 | Lazy PDF + code split | TODO | - | S | - | - | - | < 300 KB gzip |
| PR-044 | ErrorBoundary + Router + virtualize | TODO | - | M | - | - | - | 210 row mượt |
| PR-045 | Error format + request ID + OpenAPI | TODO | - | M | - | - | - | Code chuẩn |
| PR-046 | Job control UX | TODO | - | S | - | - | - | Cancel/retry/ETA |

**Phase gate 4:**
- [ ] 50 tab SSE không 503.
- [ ] Bundle < 300 KB gzip.
- [ ] List 1.000 audit < 500ms.
- [ ] OpenAPI/error format.

---

## 8. Phase 5 — Observability, testing & CI

| ID | Task | Status | Owner | Estimate | Started | Finished | Evidence | Notes |
|---|---|---|---|---|---|---|---|---|
| PR-050 | pino structured log + request ID | TODO | - | S | - | - | - | JSON log |
| PR-051 | Sentry + OpenTelemetry | TODO | - | M | - | - | - | Trace 1 audit |
| PR-052 | Prometheus metrics + dashboard + alert | TODO | - | M | - | - | - | 5 alert |
| PR-053 | Health/readiness + graceful shutdown | TODO | - | S | - | - | - | SIGTERM |
| PR-054 | Integration test (testcontainers) | TODO | - | M | - | - | - | Auth/job/quota |
| PR-055 | E2E Playwright + smoke | TODO | - | M | - | - | - | Luồng chính |
| PR-056 | Staging + migration dry-run + canary | TODO | - | M | - | - | - | Rollback |
| PR-057 | strict TS + zod + ESLint/Prettier | TODO | - | M | - | - | - | CI pass |

**Phase gate 5:**
- [ ] Log/metrics/traces/alert.
- [ ] Integration/e2e CI.
- [ ] Staging/rollback.
- [ ] strict/lint pass.

---

## 9. Phase 6 — Data platform

| ID | Task | Status | Owner | Estimate | Started | Finished | Evidence | Notes |
|---|---|---|---|---|---|---|---|---|
| PR-060 | Postgres schema + migration tool | TODO | - | L | - | - | - | up/down |
| PR-061 | Repository + dual-write | TODO | - | L | - | - | - | Diff 0 |
| PR-062 | Backfill + checksum + cutover | TODO | - | L | - | - | - | Rollback ≤ 5 phút |
| PR-063 | Redis cache/rate limit (mở rộng) | TODO | - | M | - | - | - | TTL |
| PR-064 | Object storage raw/PDF | TODO | - | M | - | - | - | Pointer DB |
| PR-065 | Queue worker + provider queues | TODO | - | L | - | - | - | Resume/cancel |
| PR-066 | Remove JSON persistence | TODO | - | M | - | - | - | Cleanup |
| PR-067 | Retention/cleanup jobs | TODO | - | S | - | - | - | Policy |

**Phase gate 6:**
- [ ] Postgres source of truth.
- [ ] Queue/worker ổn định.
- [ ] Object storage.
- [ ] Backfill/cutover/rollback pass.
- [ ] Không còn JSON live.

---

## 10. Phase 7 — Product features

| ID | Task | Status | Owner | Estimate | Started | Finished | Evidence | Notes |
|---|---|---|---|---|---|---|---|---|
| PR-070 | Brand entity + edit/merge | TODO | - | L | - | - | - | F-01 |
| PR-071 | Scheduling + recurring | TODO | - | L | - | - | - | F-02 |
| PR-072 | Notifications email/Slack/Zalo | TODO | - | M | - | - | - | Alert |
| PR-073 | Server PDF + share link + portal | TODO | - | L | - | - | - | F-03 |
| PR-074 | White-label branding | TODO | - | M | - | - | - | Logo/màu |
| PR-075 | RBAC brand-level + invitation + MFA | TODO | - | L | - | - | - | F-04 |
| PR-076 | Billing/plans/usage UI | TODO | - | L | - | - | - | F-05 |
| PR-077 | API keys/webhooks/OpenAPI | TODO | - | L | - | - | - | F-14 |
| PR-078 | i18n vi/en + timezone | TODO | - | M | - | - | - | F-13 |
| PR-079 | Question bank + model/prompt version + benchmark + QA | TODO | - | L | - | - | - | F-08/F-12 |
| PR-080 | Crawler advanced (Playwright/PDF/llms.txt/CWV) | TODO | - | L | - | - | - | F-16 |

**Phase gate 7:**
- [ ] Brand/schedule/report share/RBAC/billing.
- [ ] White-label.
- [ ] Methodology version.
- [ ] UAT 2–3 khách.

---

## 11. Phase 8 — Scale & DR

| ID | Task | Status | Owner | Estimate | Started | Finished | Evidence | Notes |
|---|---|---|---|---|---|---|---|---|
| PR-081 | 24/7, bỏ VM schedule | TODO | - | S | - | - | - | SLA |
| PR-082 | Multi-instance API + LB + session Redis | TODO | - | M | - | - | - | Zero-downtime |
| PR-083 | Load test + capacity plan | TODO | - | M | - | - | - | 50 tab/10 audit |
| PR-084 | Backup/DR drill + RPO/RTO | TODO | - | M | - | - | - | Restore ≤ 2h |
| PR-085 | Cost anomaly alert + budget guard | TODO | - | S | - | - | - | Hard stop |
| PR-086 | Multi-region/enterprise readiness | TODO | - | L | - | - | - | Deferred |

**Phase gate 8:**
- [ ] 24/7; 99.5% uptime.
- [ ] 2 API; zero-downtime.
- [ ] Load/DR pass.
- [ ] Cost guard.

---

## 12. Phase 9 — Maintenance & handover

| ID | Task | Status | Owner | Estimate | Started | Finished | Evidence | Notes |
|---|---|---|---|---|---|---|---|---|
| PR-090 | SLO/error budget + on-call | TODO | - | M | - | - | - | Dashboard |
| PR-091 | 10 runbooks | TODO | - | M | - | - | - | Drill |
| PR-092 | ADR + architecture docs | TODO | - | M | - | - | - | 8 ADR |
| PR-093 | Patch cadence/dependency policy | TODO | - | S | - | - | - | Owner |
| PR-094 | Data lifecycle/compliance/DPA | TODO | - | M | - | - | - | Deletion |
| PR-095 | Module refactor + code quality | TODO | - | L | - | - | - | < 500 dòng |
| PR-096 | Docs/index sync + repo hygiene | TODO | - | S | - | - | - | Bỏ legacy |

**Phase gate 9:**
- [ ] SLO/on-call/runbook.
- [ ] ADR/docs.
- [ ] Refactor.
- [ ] Docs sync.

---

## 13. Decision log

| Date | Decision | Rationale | Status | Owner |
|---|---|---|---|---|
| 2026-12-03 | Dùng Postgres làm source of truth | Transaction/index/migration/scale | Proposed | - |
| 2026-12-03 | Dùng Redis cho session/cache/queue | TTL/atomic/distributed | Proposed | - |
| 2026-12-03 | Modular monolith + worker | Team nhỏ, domain chưa cần microservices | Proposed | - |
| 2026-12-03 | Server-side session | Bảo mật/revoke/cookie size | Proposed | - |
| 2026-12-03 | Server-side PDF | Chất lượng/share/white-label | Proposed | - |
| 2026-12-03 | BullMQ vs pg-boss | Spike 2 ngày | Open | - |
| 2026-12-03 | Object storage | DB không chứa blob | Proposed | - |
| 2026-12-03 | Brand entity first-class | Edit/merge/RBAC/schedule | Proposed | - |

---

## 14. Blocker log

| Date | Task | Blocker | Owner | Next action |
|---|---|---|---|---|
| - | - | - | - | - |

---

## 15. Metrics baseline/target

| Metric | Baseline | Target 90 ngày | Current | Status |
|---|---:|---:|---:|---|
| Data loss incidents | unknown | 0 | - | - |
| Audit stuck > 30 phút | unknown | 0 | - | - |
| API 5xx | unknown | < 1% | - | - |
| p95 list API | unknown | < 500ms | - | - |
| Poll req/tab/phút | ~100 | < 10 | - | - |
| Tabs without 503 | ~3/IP | 50 | - | - |
| Audit High p95 | unknown | < 20 phút | - | - |
| Backup restore | chưa test | pass | - | - |
| Uptime | 10h/ngày | 99.5% | - | - |
| Cost/audit tracked | token only | USD ledger | - | - |
| E2E coverage | 0 | 100% | - | - |
| Test suite | 74 unit | + integration/e2e | 74 | - |

---

## 16. Change log

| Date | Change | By |
|---|---|---|
| 2026-12-03 | Tạo tracker + assessment docs | AI |
| 2026-12-03 | Phase plan/intent | AI |

---

## 17. Next actions (tuần này)

1. Review + approve plan/tracker.
2. Chốt Q1–Q8 + ADR-001..008.
3. Chạy PR-001 baseline metrics.
4. Chạy PR-002 backup/restore drill.
5. Tạo staging (PR-004) nếu chưa có.
6. Bắt đầu PR-010 atomic write.
