# GEOSpot — Production Readiness Assessment & Plan

> **Public-safe version:** chi tiết khai thác, đường dẫn hạ tầng và định danh server đã được lược bỏ. Bản đầy đủ chỉ lưu nội bộ.

- **Ngày lập:** 2026-12-03 · **Cập nhật:** 2026-12-12
- **Trạng thái:** Assessment hoàn tất; implementation **chưa bắt đầu**
- **Phạm vi:** kiến trúc, dữ liệu, job, bảo mật, AI/cost, API/frontend, observability, testing, deployment, maintenance, scale-up
- **Đối tượng đọc:** founder, tech lead, backend/frontend engineer, DevOps, người vận hành production
- **Baseline đã kiểm chứng:** `npm run lint` pass · `npm test` **107/107 pass** · `npm run build` pass · client bundle **1.37 MB minified / 395.85 KB gzip**

> Tài liệu này là **read-only assessment + kế hoạch**. Không có thay đổi code nào được thực hiện trong lần đánh giá này.

---

## 1. Mục đích

Bộ tài liệu này trả lời 4 câu hỏi:

1. **Kiến trúc hiện tại đang ở đâu?** — cái gì tốt, cái gì là MVP, cái gì là blocker.
2. **Nếu mở cho người dùng thật thì thiếu gì?** — tính năng, bảo mật, vận hành.
3. **Cần bổ sung gì về code/kiến trúc?** — target architecture, data model, job model, API contract.
4. **Maintain và scale như thế nào?** — SLO, backup/DR, runbook, lộ trình 0 → 1.000 org.

Kết quả được chia thành **hạng mục** để mỗi team có thể nhận việc độc lập, và một **plan + tracker** để theo dõi tiến độ thực tế.

---

## 2. Cách sử dụng bộ tài liệu

| Bước | Tài liệu | Mục đích |
|---|---|---|
| 1 | [`01-current-architecture.md`](01-current-architecture.md) | Hiểu hệ thống hiện tại trong 15 phút |
| 2 | [`02-issue-register.md`](02-issue-register.md) | Toàn bộ vấn đề P0/P1/P2 kèm bằng chứng, fix, acceptance criteria |
| 3 | [`03-data-and-jobs.md`](03-data-and-jobs.md) | Thiết kế data layer + job layer đích |
| 4 | [`04-security-auth-tenancy.md`](04-security-auth-tenancy.md) | Threat model + kiểm soát bảo mật |
| 5 | [`05-ai-cost-reliability.md`](05-ai-cost-reliability.md) | Provider, cost, quota, độ tin cậy, methodology |
| 6 | [`06-api-frontend-performance.md`](06-api-frontend-performance.md) | API contract, SSE, pagination, PDF, frontend |
| 7 | [`07-observability-testing-cicd.md`](07-observability-testing-cicd.md) | Logs/metrics/traces, test pyramid, CI/CD, staging |
| 8 | [`08-deployment-maintenance.md`](08-deployment-maintenance.md) | SLO, backup/DR, runbook, patch, data lifecycle |
| 9 | [`09-scale-up-plan.md`](09-scale-up-plan.md) | Capacity math + lộ trình scale 4 giai đoạn |
| 10 | [`10-product-features.md`](10-product-features.md) | Tính năng cần có cho người dùng thật |
| 11 | [`../codexminimal/plans/2026-12-03-production-readiness-phase-plan.md`](../codexminimal/plans/2026-12-03-production-readiness-phase-plan.md) | Kế hoạch triển khai theo phase |
| 12 | [`../codexminimal/trackers/2026-12-03-production-readiness-tracker.md`](../codexminimal/trackers/2026-12-03-production-readiness-tracker.md) | Theo dõi trạng thái từng task |

---

## 3. Định nghĩa severity

| Mức | Ý nghĩa | SLA xử lý gợi ý |
|---|---|---|
| **P0** | Có thể gây mất dữ liệu, lộ quyền, treo hệ thống, đốt tiền không kiểm soát, hoặc không thể scale. Phải xử lý trước khi mở cho nhiều người dùng. | Trong 2–4 tuần |
| **P1** | Cần cho sản phẩm bán được, vận hành ổn, bảo mật đủ tốt. Không chặn pilot nhưng chặn scale. | Trong 1–3 tháng |
| **P2** | Hoàn thiện, tối ưu, mở rộng. Có thể làm sau khi P0/P1 ổn định. | 3–6 tháng |

## 4. Định nghĩa trạng thái tracker

| Trạng thái | Ý nghĩa |
|---|---|
| `TODO` | Chưa bắt đầu |
| `IN_PROGRESS` | Đang làm |
| `BLOCKED` | Đang bị chặn; ghi rõ blocker |
| `DONE` | Đã xong + có evidence |
| `DEFERRED` | Chủ động hoãn; ghi lý do |
| `CANCELLED` | Không còn cần thiết |

**Definition of Done (DoD) chung:**

1. Code + test + lint + build pass.
2. Có ít nhất một test chứng minh hành vi mới (unit/integration/e2e tùy phạm vi).
3. Có evidence trong tracker (command output, screenshot, log, PR link).
4. Không làm hỏng invariant trong [`docs/ai/protected-files.md`](../ai/protected-files.md).
5. Cập nhật docs/index liên quan.
6. Có rollback hoặc feature flag nếu thay đổi rủi ro.

---

## 5. Kết luận điều hành

GEOSpot hiện là một **modular monolith single-process** với domain logic tốt hơn mặt bằng MVP: scoring deterministic, pipeline AI có kiểm soát chi phí, OIDC BFF, SSRF guard, Docker + CI + tài liệu vận hành. Nó phù hợp cho **pilot 1–20 tổ chức, vài chục audit/tháng**.

Nhưng kiến trúc hiện tại **chưa phải SaaS multi-tenant production**:

- **Data layer:** JSON file, ghi toàn bộ file mỗi lần update, không atomic, lỗi ghi bị nuốt, corrupt file có thể bị ghi đè bằng seed.
- **Job layer:** pipeline chạy in-process, không queue, không cancel, không timeout, restart là treo/mất job.
- **API/frontend:** 1.8 giây × 3 request, Nginx 300 request/phút/IP, payload full audit → tự bóp nghẹt người dùng.
- **Security:** session/role/revocation chưa đủ chặt, admin surface chưa được giới hạn, thiếu CSP/CSRF.
- **Cost:** không quota, không budget cap, không cancel; một org_admin có thể đốt tiền toàn hệ thống.
- **Ops:** single VM, lịch vận hành hạn chế, backup thủ công, gần như không observability.

**Không cần rewrite.** Giữ 70–80% domain logic và UI; ưu tiên **data durability → job reliability → security → API performance → observability → Postgres/Redis/queue → product features → scale**.

### 5.1. Scorecard

| Trụ cột | Hiện tại | Mục tiêu 6 tháng | Ghi chú |
|---|---:|---:|---|
| Domain/product logic | 4/5 | 4.5/5 | Giữ nguyên, chỉ tách module |
| Kiến trúc ứng dụng | 2/5 | 4/5 | Modular monolith + worker |
| Data layer | 1/5 | 4.5/5 | Postgres + object storage |
| Background jobs | 1.5/5 | 4.5/5 | Queue + worker + cancel/timeout |
| Auth & tenancy | 3/5 | 4.5/5 | Server session + RBAC brand-level |
| Bảo mật | 2.5/5 | 4.5/5 | CSP/CSRF/secret manager/egress |
| Observability | 1/5 | 4.5/5 | Logs/metrics/traces/alerts |
| Testing/CI | 2.5/5 | 4.5/5 | Integration/e2e/staging |
| Deployment/ops | 2/5 | 4.5/5 | 24/7, HA, DR |
| Khả năng scale | 1/5 | 4.5/5 | 2+ API, worker pool, Postgres |

### 5.2. Top 10 blocker

| # | ID | Blocker | Hệ quả nếu không xử lý |
|---|---|---|---|
| 1 | P0-01 | JSON file persistence | Mất data, block event loop, không scale ngang |
| 2 | P0-02 | Pipeline in-process, không queue/cancel/timeout | Audit treo, đốt tiền, restart mất job |
| 3 | P0-03 | Polling + rate limit + full payload | 503 khi 3 tab/IP, bandwidth/CPU tăng |
| 4 | P0-04 | Session/role/revocation chưa đủ chặt | Chiếm session/leo quyền, login loop |
| 5 | P0-05 | Không quota/ngân sách AI | Một user đốt tiền toàn hệ thống |
| 6 | P0-06 | SSRF bypass qua DNS, port tùy ý, không giới hạn size | SSRF/DoS/pháp lý |
| 7 | P0-07 | Không timeout/circuit breaker | Một call treo làm audit treo vô hạn |
| 8 | P0-08 | Backup thủ công, single VM, 10h/ngày | Mất data, downtime ngoài giờ, không SLA |
| 9 | P0-09 | Hard delete, không audit log, không report snapshot | Mất data, không tái lập báo cáo |
| 10 | P0-10 | Keycloak + orgs.json dual source | Lệch quyền, org/user mồ côi |

---

## 6. Nguyên tắc triển khai

1. **Không rewrite.** Sửa dần theo strangler pattern; giữ API/UI hiện tại càng lâu càng tốt.
2. **Data trước, feature sau.** Không thêm provider/tính năng AI mới khi data/job chưa an toàn.
3. **Modular monolith + worker.** Không microservices, không Kubernetes ở giai đoạn đầu.
4. **Postgres là source of truth.** Redis cho session/cache/rate limit/queue; object storage cho raw/PDF.
5. **Mọi tác vụ dài là job.** API chỉ nhận request, trả `202 + job_id`.
6. **Mọi thứ có tenant_id.** Enforce ở repository + Postgres RLS nếu cần.
7. **Đo trước khi tối ưu.** Mỗi thay đổi phải có baseline + metric + acceptance criteria.
8. **Không phá invariant.** Đọc `docs/ai/protected-files.md` trước khi sửa file critical.

---

## 7. Giả định & điều cần chốt

Các quyết định dưới đây ảnh hưởng trực tiếp đến plan; cần founder/tech lead chốt:

| # | Câu hỏi | Mặc định đề xuất |
|---|---|---|
| Q1 | Mô hình kinh doanh: bán cho agency hay self-serve? | **Agency-first**, sau đó self-serve |
| Q2 | SLA: 24/7 hay giờ hành chính? | **24/7** nếu có khách trả tiền ngoài giờ |
| Q3 | Có cần client portal/white-label ngay? | **Có**, là điểm bán của agency |
| Q4 | Ngân sách AI/tháng tối đa? | Đặt hard cap theo org + global |
| Q5 | Thị trường: chỉ Việt Nam hay Malaysia/Singapore? | **Việt Nam trước**, i18n sẵn sàng |
| Q6 | Dữ liệu có yêu cầu residency/compliance? | Chưa; thiết kế để bật sau |
| Q7 | Team size? | Giả định **2–3 engineer**; 1 người thì giãn x2 |
| Q8 | Có chấp nhận downtime ngắn khi migrate? | Có, nhưng phải có rollback |

---

## 8. Decision log (đề xuất, chờ duyệt)

| ID | Quyết định | Lý do | Trạng thái |
|---|---|---|---|
| ADR-001 | Dùng **PostgreSQL** làm system of record | Cần transaction, index, migration, multi-instance | Proposed |
| ADR-002 | Dùng **Redis** cho session/cache/rate limit/queue | TTL, atomic, distributed | Proposed |
| ADR-003 | **Modular monolith + worker**, không microservices | Team nhỏ, domain chưa cần tách | Proposed |
| ADR-004 | **Server-side session**, bỏ token phiên khỏi cookie | Bảo mật, revocation, cookie size | Proposed |
| ADR-005 | **Server-side PDF** (Playwright) + share link | Chất lượng báo cáo, client portal | Proposed |
| ADR-006 | **BullMQ + Redis** hoặc **pg-boss** cho job queue | Chọn sau spike 2 ngày; ưu tiên pg-boss nếu muốn ít thành phần | Proposed |
| ADR-007 | **Object storage** (GCS/S3) cho raw response/PDF | DB không nên chứa blob lớn | Proposed |
| ADR-008 | **Brand là entity first-class** | Sửa identity, merge domain, RBAC, scheduling | Proposed |

---

## 9. Baseline verification (2026-12-12)

| Kiểm tra | Kết quả | Ghi chú |
|---|---|---|
| `npm run lint` | PASS | `tsc --noEmit` |
| `npm test` | PASS 107/107 | 18 file test, liệt kê thủ công trong `package.json` |
| `npm run build` | PASS | Vite + esbuild |
| Client bundle | 1.37 MB minified / 395.85 KB gzip | Vite cảnh báo chunk > 500 KB |
| Node local | v20.19.4 | Production yêu cầu Node 24 |
| Dữ liệu local | `audits.json` ~45 KB, `ai-cache.json` ~2.7 KB | Chưa đại diện production |
| Git | Có `.git` | Repo GitHub; không commit secret |

---

## 10. Change log

| Ngày | Thay đổi | Người thực hiện |
|---|---|---|
| 2026-12-03 | Tạo bộ tài liệu assessment + plan + tracker | AI assessment |
