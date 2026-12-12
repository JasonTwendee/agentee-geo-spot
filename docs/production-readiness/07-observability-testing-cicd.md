# 07 — Observability, Testing & CI/CD

- **Mục tiêu:** biết hệ thống đang làm gì, phát hiện lỗi trước khách, và deploy an toàn.
- **Liên quan:** P1-05, P1-06, P1-07, P2-01, P2-02; phase 5, 9.
- **Hiện trạng:** gần như chỉ `console.log`; 107 unit test; CI verify + build image; không staging/e2e.

---

## 1. Observability

### 1.1. Ba trụ cột

| Trụ cột | Công cụ đề xuất | Mục đích |
|---|---|---|
| Logs | `pino` → stdout JSON → Loki/Cloud Logging | Debug, audit |
| Metrics | Prometheus + Grafana (hoặc GCP Monitoring) | SLO, alert |
| Traces | OpenTelemetry → Tempo/Jaeger/Datadog | Theo dõi 1 audit xuyên provider |
| Errors | Sentry (backend + frontend) | Exception, release |

### 1.2. Log schema

```json
{
  "ts": "2026-12-03T10:00:00.000Z",
  "level": "info",
  "request_id": "req_abc",
  "org_id": "org_123",
  "audit_id": "audit_456",
  "job_id": "job_789",
  "provider": "openai",
  "model": "gpt-4.1-mini",
  "event": "ai.collect.completed",
  "duration_ms": 6200,
  "tokens_in": 1500,
  "tokens_out": 300,
  "cost_usd": 0.012,
  "status": "success",
  "msg": "collected response"
}
```

**Quy tắc:**

- Không log raw prompt/response đầy đủ (PII/chi phí log).
- Log `prompt_hash`, `response_hash`, `length`, `model`, `tokens`.
- Log lỗi kèm `error_code`, không stack trace ra client.
- `request_id` xuyên suốt API → job → provider.
- Sampling: 100% error, 10–20% success nếu volume lớn.

### 1.3. Metrics

| Nhóm | Metric | Label |
|---|---|---|
| HTTP | `http_requests_total` | method, route, status |
| HTTP | `http_request_duration_ms` | route, p50/p95/p99 |
| Audit | `audit_total` | level, status |
| Audit | `audit_duration_ms` | level |
| Job | `job_queue_depth` | type, status |
| Job | `job_duration_ms` | type |
| Job | `job_failures_total` | type, reason |
| AI | `ai_calls_total` | provider, model, status |
| AI | `ai_tokens_total` | provider, type |
| AI | `ai_cost_usd_total` | org, provider |
| AI | `ai_latency_ms` | provider |
| Cache | `ai_cache_hit_rate` | bucket |
| Crawl | `crawl_pages_total` | status |
| DB | `db_query_duration_ms` | query |
| Redis | `redis_latency_ms` | command |
| System | `process_cpu`, `process_memory`, `disk_used` | host |
| Business | `active_orgs`, `audits_per_org` | plan |

### 1.4. Traces

Span cho mỗi audit:

```text
audit:<id>
  ├── crawl
  │    ├── robots
  │    ├── sitemap
  │    └── page ×N
  ├── detect_identity
  ├── generate_questions
  ├── collect ×N
  │    ├── cache_lookup
  │    ├── provider_call
  │    └── citation_probe
  ├── analyze ×N
  ├── score
  ├── synthesize
  └── render_report
```

- Attribute: `org_id`, `audit_id`, `level`, `platform`, `model`, `tokens`, `cost`.
- Không đưa raw prompt vào span.

### 1.5. Dashboard

**Operational:**

- Request rate/latency/error.
- Queue depth, job duration, failure.
- Provider latency/error/cost.
- DB/Redis/disk.
- Audit stuck.

**Business:**

- Active orgs, audit/org, cost/org.
- Cache hit rate.
- Conversion trial → paid (khi có billing).

**Audit detail:**

- Timeline từng bước.
- Provider calls + cost.
- Lỗi + retry.

### 1.6. Alert

| Alert | Điều kiện | Severity |
|---|---|---|
| API 5xx | > 1% trong 5 phút | P1 |
| API latency | p95 > 2s trong 5 phút | P1 |
| Queue lag | > 5 phút | P1 |
| Job stuck | running > timeout + 5 phút | P1 |
| Provider error | > 10% trong 5 phút | P1 |
| Cost anomaly | > 2× trung bình 7 ngày | P1 |
| Disk | > 80% | P1 |
| DB connections | > 80% pool | P1 |
| Backup fail | bất kỳ | P1 |
| Cert expiry | < 14 ngày | P1 |
| Login fail | > 20/phút/IP | P2 |

- Alert đến Slack + email/PagerDuty.
- Runbook link trong alert.
- Không alert quá nhiều; tránh fatigue.

---

## 2. Testing

### 2.1. Test pyramid

```text
        ┌─────────────┐
        │  E2E (10%)  │  Playwright: login → create → run → report
        ├─────────────┤
        │ Integration │  API + Postgres/Redis + provider mock
        │   (30%)     │
        ├─────────────┤
        │ Unit (60%)  │  scoring, helpers, validation, auth logic
        └─────────────┘
```

### 2.2. Hiện tại

- 107 unit test, pass.
- Test list thủ công trong `package.json`.
- Không integration/e2e.
- Không contract test provider.
- Không load test.
- Không security test.

### 2.3. Đề xuất

**Unit:**

- Scoring, IAB, audit levels, site identity, URL security, citation, org store, tenancy.
- Thêm zod schema, cost calculator, quota, job state machine.
- Chạy `tsx --test "**/*.test.ts"` hoặc config.

**Integration:**

- Testcontainers Postgres + Redis.
- API route: auth, tenancy, quota, create/run/cancel.
- Repository: CRUD, soft delete, migration.
- Job: enqueue → worker → success/fail/retry/cancel.
- Mock AI provider bằng HTTP server/fixture.

**Contract:**

- Record fixture từ provider (không gọi thật trong CI).
- Test parse response OpenAI/Anthropic/DeepSeek/Gemini.
- Chạy real provider monthly với budget cap (staging).

**E2E:**

- Playwright: login Keycloak test realm → tạo audit Low → duyệt câu hỏi → chạy → xem report → export PDF.
- Mobile viewport 390px.
- Cross-org IDOR.
- Cancel/retry.
- Share link.

**Load:**

- k6: 50 tab SSE/poll; 10 audit đồng thời; 100 list request/s.
- Đo p95, error, queue lag, memory.

**Security:**

- OWASP ZAP baseline.
- Dependency scan.
- SSRF harness.
- Auth matrix.

### 2.4. Test data

- Seed test org/brand/audit riêng; không dùng sample Twendee production.
- Reset DB giữa test.
- Không gọi AI thật trong CI mặc định.
- Staging dùng key riêng, budget cap.

---

## 3. CI/CD

### 3.1. Hiện tại

```text
push main/tag
  → verify: npm ci + lint + test + build
  → build image + push GHCR
  → VM pull latest / update.sh
```

**Thiếu:** integration, e2e, migration, security scan, staging, smoke, canary, rollback tự động.

### 3.2. Pipeline đích

```text
PR:
  1. install
  2. lint + format check
  3. typecheck strict
  4. unit test
  5. integration test (Postgres/Redis testcontainers)
  6. build
  7. security scan (npm audit, Trivy, secret scan)
  8. OpenAPI diff
  9. preview deploy (optional)

main:
  1. tất cả PR checks
  2. build image (SHA tag)
  3. deploy staging
  4. migration dry-run
  5. smoke test staging
  6. e2e staging
  7. manual approve
  8. deploy production (canary 10% → 100%)
  9. smoke production
  10. rollback nếu fail
```

### 3.3. Migration

- Mỗi migration có `up`/`down`.
- CI chạy `migrate up` trên DB trống + `down` + `up` lại.
- Staging chạy migration trước app.
- Production: expand → deploy → contract (không destructive trong cùng release).
- Backup trước migration.
- Rollback plan: code cũ + schema tương thích.

### 3.4. Staging

- Cùng image, DB nhỏ, Keycloak test realm.
- Dữ liệu anonymized/seed.
- Không dùng key production.
- Truy cập nội bộ/VPN.
- Chạy e2e + load nhẹ.

### 3.5. Release

- Tag semantic version `v1.2.3`.
- Changelog generated.
- Feature flag cho thay đổi lớn.
- Canary/blue-green nếu có 2 instance.
- Rollback bằng image SHA + migration down nếu an toàn.

### 3.6. Supply chain

- Pin GitHub Actions theo SHA.
- `npm ci` + lockfile.
- SBOM (đã có trong build).
- Trivy scan image; fail nếu critical.
- Secret scan (gitleaks).
- Dependency update (Renovate) hàng tuần.

---

## 4. Code quality

### 4.1. Type safety

- Bật `strict: true`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`.
- Sửa dần theo module; không big-bang.
- `zod` cho env/request/persisted.
- Không dùng `any` mới; ESLint rule.

### 4.2. Module hóa

| File hiện tại | Dòng | Tách thành |
|---|---:|---|
| `server.ts` | 872 | `http/routes/*`, `http/middleware/*` |
| `server/aiClients.ts` | 2.613 | `providers/{gemini,openai,anthropic,deepseek}.ts`, `ai/prompts.ts`, `ai/collection.ts`, `ai/classification.ts` |
| `server/store.ts` | 994 | `modules/audits/service.ts`, `jobs/*`, `repositories/*` |
| `server/crawler.ts` | 1.082 | `crawler/{fetch,parse,score}.ts` |
| `ReportPdfTab.tsx` | 1.183 | `report/sections/*` |
| `App.tsx` | 886 | `app/*`, `hooks/*` |

- Giữ API contract; refactor từng phần có test.
- Không đổi behavior trong PR refactor.

### 4.3. Lint/format

- ESLint flat config + `@typescript-eslint`.
- Prettier.
- CI `lint` + `format:check`.
- Import order, no unused, no floating promise.

### 4.4. Documentation

- ADR cho quyết định lớn.
- OpenAPI.
- Runbook.
- Provider matrix.
- Architecture diagram.
- Changelog.

---

## 5. Acceptance criteria

- [ ] Log JSON có request/job/audit ID.
- [ ] Trace 1 audit đầy đủ trên dashboard.
- [ ] 5 alert cốt lõi hoạt động.
- [ ] Unit + integration + e2e trong CI.
- [ ] Staging deploy tự động.
- [ ] Migration dry-run + smoke + rollback.
- [ ] Trivy/secret scan fail critical.
- [ ] `tsc` strict pass.
- [ ] ESLint/Prettier pass.
- [ ] Load test 50 tab + 10 audit pass.

---

## 6. Kết luận

Observability và testing là **bảo hiểm** cho mọi thay đổi sau này. Ưu tiên:

1. pino + request ID + Sentry (1 tuần).
2. Integration test cho auth/tenancy/job (2 tuần).
3. Staging + smoke + migration (2–3 tuần).
4. Metrics/tracing/alert (3–4 tuần).
5. Refactor module (song song, sau khi có test).

Không refactor lớn trước khi có integration test.
