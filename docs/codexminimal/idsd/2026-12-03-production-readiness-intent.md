# Production Readiness — Intent Contract

- **Date:** 2026-12-03
- **Stage:** implementation-ready (planning)
- **Classification:** idsd
- **Assessment:** [`docs/production-readiness/README.md`](../../production-readiness/README.md)
- **Issue register:** [`docs/production-readiness/02-issue-register.md`](../../production-readiness/02-issue-register.md)

## Intent

Đưa GEOSpot từ một **MVP single-process, JSON-file** thành một **SaaS multi-tenant production-ready** cho agency/khách hàng thật, mà không rewrite domain logic/UI.

Mục tiêu cuối:

- Dữ liệu không mất, có backup/restore, có audit trail.
- Audit không treo, có queue/cancel/retry/timeout, scale ngang được.
- Người dùng không tự bóp nghẹt hệ thống bằng polling/rate limit.
- Chi phí AI có quota/ledger/billing.
- Bảo mật đủ để bán cho agency: session server-side, RBAC, SSRF hardened, secrets managed.
- Có observability, staging, e2e, SLO, runbook.
- Có các tính năng cốt lõi: brand entity, scheduling/alerts, report share/white-label, team/RBAC, billing.

## Non-goals (trong 90 ngày đầu)

- Không microservices/Kubernetes ở giai đoạn đầu.
- Không rewrite UI/design system.
- Không thêm nhiều AI provider mới trước khi cost/quota ổn.
- Không self-service signup khi chưa có billing/quota.
- Không multi-region/data residency giai đoạn 1.
- Không mobile app native.
- Không tự động sửa website khách.
- Không cam kết SLA 99.9% trước khi có HA/DR.

## Bounded specification

### Trong phạm vi

1. **Data durability:** atomic write, backup, quarantine, schema version, Postgres migration, object storage.
2. **Job reliability:** timeout, watchdog, cancel, idempotency, queue, worker, resume.
3. **Security:** server-side session, revoke, re-check membership, CSRF/CSP, Keycloak admin private, SSRF hardening, secrets.
4. **API/frontend:** SSE, summary, pagination, ETag, rate limit theo user, lazy PDF, ErrorBoundary, virtualization.
5. **Observability/testing:** pino, OTel, Sentry, Prometheus, integration/e2e, staging, CI/CD.
6. **Product:** brand entity/edit, scheduling, notifications, report share/server PDF/white-label, RBAC/invitations, billing, i18n, API/webhooks.
7. **Ops:** 24/7, SLO, backup/DR, runbooks, patch cadence, data lifecycle.
8. **Scale:** Stage 0–2 (10 → 1.000 org), load test, queue/rate limit.

### Ngoài phạm vi

- Stage 3 enterprise/multi-region.
- SOC2/ISO27001 certification (chỉ chuẩn bị).
- Marketplace/benchmark toàn cầu.
- AI agent tự động fix.
- On-prem/private deployment.

## Success metrics

| Metric | Baseline | Target 90 ngày |
|---|---:|---:|
| Data loss incidents | unknown | 0 |
| Audit stuck > 30 phút | unknown | 0 |
| API 5xx | unknown | < 1% |
| p95 list API | unknown | < 500ms |
| Poll requests/tab/phút | ~100 | < 10 |
| Concurrent tabs without 503 | ~3/IP | 50 |
| Audit completion p95 High | unknown | < 20 phút |
| Backup restore | chưa test | pass drill |
| Uptime | 10h/ngày | 99.5% (24/7) |
| Cost/audit tracked | token only | USD ledger |
| Security critical | unknown | 0 |
| E2E coverage luồng chính | 0 | 100% |
| Test suite | 74 unit | + integration/e2e |

## Decisions

1. **Modular monolith + worker** — không microservices.
2. **PostgreSQL** là source of truth; **Redis** cho session/cache/rate limit/queue.
3. **Object storage** cho raw response/crawl snapshot/PDF.
4. **BullMQ + Redis** hoặc **pg-boss** cho job queue (spike 2 ngày để chọn).
5. **Server-side session**; bỏ token phiên khỏi cookie.
6. **Brand là entity first-class**; audit gắn `brand_id`.
7. **Server-side PDF** (Playwright) + share link + white-label.
8. **Strangler migration**: JSON + Postgres dual-write → cutover → xoá JSON.
9. **Feature flags** cho backend migration/provider rollout.
10. **Không phá invariant** trong `docs/ai/protected-files.md`.

## Constraints

- Team giả định 2–3 engineer; 1 người thì timeline x2.
- Không downtime dài; maintenance window tối đa 2 giờ.
- Ngân sách hạ tầng giai đoạn 1: ≤ $250/tháng (chưa AI).
- AI cost phải được kiểm soát theo org/plan.
- Dữ liệu khách không được leak cross-org.
- Phải giữ API/UI hiện tại trong giai đoạn migration.
- Không dùng key production ở staging/CI.
- Không commit secret.

## Risks

| Risk | Mitigation |
|---|---|
| Migration Postgres làm mất data | Dual-write + backfill + checksum + rollback flag |
| Refactor làm hỏng scoring | Golden test + không đổi behavior |
| Queue provider limit | Distributed rate limit + circuit breaker |
| Cost tăng khi scale | Quota + ledger + alert |
| Keycloak outage | Runbook + backup + health check |
| Team nhỏ không kịp | Ưu tiên P0; defer P2; phase gate |
| Staging khác production | Cùng image/config pattern; smoke test |
| Security incident | Revoke/rotate/runbook/postmortem |

## Evidence (assessment)

- `npm run lint` pass.
- `npm test` 74/74 pass.
- `npm run build` pass.
- Bundle 1.37 MB minified / 395.85 KB gzip.
- Code review findings: xem `02-issue-register.md`.
- Không có thay đổi code trong assessment.

## Traceability

| Phase | Issues |
|---|---|
| 0 Baseline | assessment, backup baseline |
| 1 Data durability | P0-01, P0-08, P0-09 |
| 2 Jobs/cost/reliability | P0-02, P0-05, P0-07 |
| 3 Security | P0-04, P0-06, P0-10 |
| 4 API/frontend | P0-03, P1-04, P1-14, P2-03, P2-04 |
| 5 Observability/testing | P1-05, P1-06, P1-07 |
| 6 Data platform | P0-01, P0-02, P0-10 |
| 7 Product features | P1-01..P1-13, P2-09 |
| 8 Scale/DR | P0-08, P2-05, P2-06 |
| 9 Maintenance | P2-01, P2-02, P2-07, P2-08, P2-10 |

## Follow-up

1. Review + approve plan/tracker.
2. Chốt Q1–Q8 trong `README.md`.
3. Bắt đầu Phase 0 (baseline + backup).
4. Tạo staging + test data.
5. Kickoff Phase 1 (data durability).
6. Cập nhật tracker mỗi tuần.
7. Cập nhật `docs/ai` indexes sau khi hoàn thành phase.
