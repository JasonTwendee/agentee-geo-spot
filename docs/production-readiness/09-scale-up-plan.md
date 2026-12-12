# 09 — Scale-Up Plan

- **Mục tiêu:** trả lời “khi có 10 / 100 / 1.000 org thì kiến trúc phải thay đổi gì?”
- **Liên quan:** P0-01, P0-02, P0-03, P0-08; phase 6, 8.
- **Nguyên tắc:** scale theo **nút thắt đo được**, không theo cảm giác. Mỗi stage có trigger + metric + rollback.

---

## 1. Capacity math

### 1.1. JSON persistence

Giả định:

- Audit High 3 AI = 210 response.
- Pipeline update/persist mỗi 2 response → ~105 lần.
- `audits.json` kích thước `S` MB.

```text
disk_write_per_audit ≈ 105 × S
```

| Số audit trong file | S | Write/audit High |
|---:|---:|---:|
| 100 | 10 MB | 1.05 GB |
| 500 | 50 MB | 5.25 GB |
| 1.000 | 100 MB | 10.5 GB |
| 5.000 | 500 MB | 52.5 GB |

- `writeFileSync` block event loop; càng nhiều audit càng tệ.
- **Kết luận:** JSON chỉ dùng được < 100 audit/file, tức < 20–30 org.

### 1.2. AI cache

- 2.000 entry/bucket × 3–10 KB = 6–20 MB.
- High audit: ~210 response + 210 classification = 420 lần `persist`.
- Write/audit ≈ 420 × 6–20 MB = **2.5–8.4 GB**.

### 1.3. Polling

```text
3 request / 1.8 giây = 100 request/phút/tab
3 tab = 300 request/phút = Nginx limit/IP
```

- Với 100 user concurrent, 1 tab/user → 10.000 request/phút → 166 req/s.
- Nếu dùng IP limit, NAT công ty 10 người đã 1.000 request/phút.

### 1.4. Payload

- High audit 0.5–1 MB.
- 33 poll/phút → 16–33 MB/phút/tab.
- 10 tab → 160–330 MB/phút.

### 1.5. AI concurrency

- 4 call/audit.
- 10 audit đồng thời → 40 call.
- Gemini pacing 1.1s → max ~54 RPM; 40 call demand vượt.
- OpenAI 250ms → max 240 RPM.
- Cần queue theo provider + distributed rate limit.

### 1.6. Audit duration

| Bước | High 3 AI | Giả định |
|---|---:|---|
| Crawl 30 trang | 3–5 phút | 4 batch, 9s/page |
| Questions | 1–2 phút | LLM |
| Collect 210 call | 5–10 phút | 4 concurrency, 6s/call |
| Analyze 210 | 3–5 phút | 4 concurrency, 3s/call |
| Synthesize/translate | 1–2 phút | LLM |
| **Tổng** | **13–24 phút** | Chưa tính retry |

- Với 10 audit đồng thời, throughput giảm; cần worker pool.

---

## 2. Stage overview

| Stage | Org | Audit/tháng | Concurrent audit | Kiến trúc | Chi phí hạ tầng/tháng |
|---|---:|---:|---:|---|---:|
| **0 — Pilot** | < 20 | < 200 | 1–2 | 1 VM + 1 app + JSON | $23–35 |
| **1 — Production nhỏ** | 20–100 | 200–2.000 | 5–10 | 2 API + 2–4 worker + Postgres + Redis | $100–250 |
| **2 — SaaS** | 100–1.000 | 2k–20k | 20–50 | LB/ASG hoặc K8s + worker pool + replica + warehouse | $500–1.500 |
| **3 — Enterprise** | 1.000+ | 20k+ | 100+ | Multi-region, tenant isolation, dedicated worker | $2.000+ |

> Số liệu là ước lượng khởi điểm; phải load test để chốt.

---

## 3. Stage 0 — Pilot (hiện tại)

### 3.1. Phù hợp

- < 20 org, < 200 audit/tháng.
- 1–2 audit đồng thời.
- Khách chấp nhận business hours.

### 3.2. Bắt buộc sửa

- P0-01 atomic write + backup.
- P0-02 timeout/cancel/watchdog.
- P0-04 session/revoke.
- P0-08 backup + 24/7 nếu có khách.
- P0-03 giảm polling hoặc nâng rate limit.
- P0-05 quota cơ bản.

### 3.3. Hạ tầng

- 1 VM 4 vCPU/8 GB (thay VM nhỏ hơn nếu chạy Keycloak).
- Managed Postgres nhỏ + Redis nhỏ (hoặc self-host có backup).
- Object storage cho raw/PDF.
- External uptime.

### 3.4. Exit criteria

- Không mất data khi restart/disk full.
- Audit không treo > 30 phút.
- 20 tab đồng thời không 503.
- Backup restore pass.

---

## 4. Stage 1 — Production nhỏ

### 4.1. Trigger

- > 20 org hoặc > 200 audit/tháng.
- > 5 audit đồng thời.
- Khách yêu cầu 24/7/SLA.
- JSON write > 1 GB/audit hoặc event loop lag > 100ms.

### 4.2. Kiến trúc

```text
LB/Nginx
  ├── API #1
  ├── API #2
  └── Worker #1..#4
        │
        ├── Postgres primary + replica
        ├── Redis (session/cache/queue/rate limit)
        └── Object storage
```

- API stateless; session Redis.
- Worker riêng; scale theo queue.
- Postgres managed (PITR).
- Redis managed.
- CDN cho static/PDF.

### 4.3. Việc chính

- P0-01/P0-02 target: Postgres + queue + object storage.
- P0-03 SSE + pagination.
- P0-05 quota/usage.
- P1-05 observability.
- P1-06 staging/e2e.
- P1-01 brand entity.
- P1-02 scheduling.

### 4.4. Exit criteria

- 10 audit đồng thời; p95 API < 500ms.
- Queue lag < 2 phút.
- 99.5% uptime.
- RPO 15 phút/RTO 2 giờ.

---

## 5. Stage 2 — SaaS

### 5.1. Trigger

- > 100 org hoặc > 2.000 audit/tháng.
- > 20 audit đồng thời.
- Cần multi-region/read scale.
- DB CPU > 60% kéo dài.

### 5.2. Kiến trúc

- Load balancer + autoscaling group hoặc Kubernetes.
- API 3–6 replica.
- Worker pool theo provider:
  - `worker-gemini`, `worker-openai`, `worker-claude`, `worker-deepseek`.
- Postgres primary + 1–2 read replica; PgBouncer.
- Redis cluster/sentinel.
- Warehouse (BigQuery/ClickHouse) cho analytics/benchmark.
- Queue partition theo provider/org.
- Object storage + CDN.

### 5.3. Việc chính

- Provider-aware queue + distributed rate limit.
- Read replica cho list/report.
- Partition `responses`/`usage_ledger`.
- Cost/billing.
- Benchmark/industry.
- Multi-region read (optional).

### 5.4. Exit criteria

- 50 audit đồng thời; p95 API < 500ms.
- 99.9% uptime.
- Cost/audit tracked.
- Benchmark sample đủ lớn.

---

## 6. Stage 3 — Enterprise

### 6.1. Trigger

- > 1.000 org hoặc > 20.000 audit/tháng.
- Khách yêu cầu data residency/SOC2/SSO.
- Multi-region.

### 6.2. Kiến trúc

- Multi-region active-passive (trước), active-active (sau).
- Tenant isolation: schema/dedicated DB cho enterprise.
- SSO/SCIM.
- Dedicated worker pool cho tenant lớn.
- Data residency region tag.
- 99.9–99.95% SLA.

### 6.3. Việc chính

- SOC2/GDPR/ISO27001 nếu cần.
- Multi-region DB/object storage.
- Incident/compliance program.
- Dedicated support.

---

## 7. Database scale

### 7.1. Index

```sql
create index audits_org_created_idx on audits(org_id, created_at desc);
create index audits_brand_created_idx on audits(org_id, brand_id, created_at desc);
create index responses_audit_platform_idx on responses(audit_id, platform, status);
create index jobs_queue_idx on jobs(status, run_at) where status in ('queued','running');
create index usage_org_period_idx on usage_ledger(org_id, created_at);
```

### 7.2. Partition

- `responses` theo `audit_id` hash nếu > 10M row.
- `usage_ledger`, `audit_logs` theo tháng.
- `jobs` archive > 90 ngày.

### 7.3. Read replica

- List/report/benchmark đọc replica.
- Write/consistency đọc primary.
- Replica lag alert > 5s.

### 7.4. Connection pool

- PgBouncer transaction mode.
- Pool size theo API/worker.
- Statement timeout 30s; idle in transaction 60s.

---

## 8. Queue & provider scale

### 8.1. Queue partition

```text
queue:collect:gemini
queue:collect:openai
queue:collect:claude
queue:collect:deepseek
queue:analyze
queue:crawl
queue:report
queue:notify
```

- Worker riêng theo queue.
- Priority theo plan.
- Dead-letter + replay.

### 8.2. Rate limit

- Redis token bucket theo provider.
- Gemini: RPM/TPM thấp; pacing 1.1s.
- OpenAI: RPM cao; 250ms.
- Anthropic: RPM/TPM; prompt caching.
- DeepSeek/OpenRouter: theo plan.

### 8.3. Backpressure

- Queue lag > 10 phút → `429` cho audit mới.
- Per-org concurrency.
- Trial ưu tiên thấp.

---

## 9. Frontend/edge scale

- CDN static + PDF.
- Nginx chỉ proxy API.
- Brotli/gzip.
- HTTP/2/3.
- SSE qua LB; sticky không cần nếu session Redis.
- Pagination/virtualization.
- Code splitting.
- Image optimization.

---

## 10. Load test plan

### 10.1. Scenarios

| Scenario | Mục tiêu |
|---|---|
| 50 tab SSE | Không 503; CPU < 70% |
| 10 audit đồng thời | Queue lag < 2 phút |
| 100 list req/s | p95 < 500ms |
| 1.000 audit list | < 500ms |
| 210 response detail | < 1s |
| PDF render | < 5s |
| DB failover | < 2 phút |
| Worker kill | job resume |

### 10.2. Công cụ

- k6 cho HTTP/SSE.
- Playwright cho e2e.
- `autocannon` cho API.
- GCP monitoring/Cloud Profiler.

### 10.3. Đo

- p50/p95/p99 latency.
- Error rate.
- CPU/memory/event loop lag.
- DB connections/CPU.
- Redis latency.
- Queue depth/duration.
- AI cost/audit.

---

## 11. Scale triggers

| Metric | Threshold | Hành động |
|---|---|---|
| Event loop lag | > 100ms p95 | Scale API; tách worker |
| API p95 | > 1s | Scale API; index |
| Queue lag | > 5 phút | Scale worker |
| DB CPU | > 70% 15 phút | Read replica/scale |
| Redis latency | > 10ms | Scale Redis |
| Disk | > 80% | Retention/expand |
| Cost/audit | > 1.5× baseline | Review model/cache |
| Audit fail | > 2% | Circuit/alert |

---

## 12. Không nên làm

- Không microservices trước Stage 2.
- Không Kubernetes khi chưa có Postgres/queue/observability.
- Không multi-region khi chưa có 100 org.
- Không tự viết queue nếu dùng được BullMQ/pg-boss.
- Không scale API khi JSON file vẫn là source of truth.

---

## 13. Kết luận

Scale không phải “thêm server”, mà là **bỏ nút thắt đúng lúc**:

1. Stage 0: data an toàn + job không treo.
2. Stage 1: Postgres + Redis + worker + SSE.
3. Stage 2: provider-aware queue + read replica + billing.
4. Stage 3: multi-region + enterprise isolation.

Mỗi stage có trigger/metric/exit criteria; không nhảy cóc.
