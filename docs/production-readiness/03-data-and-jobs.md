# 03 — Data & Job Architecture

- **Mục tiêu:** biến dữ liệu và pipeline từ “file + promise” thành **PostgreSQL + Redis + object storage + worker queue**.
- **Liên quan:** P0-01, P0-02, P0-05, P0-09, P0-10; phase 1, 2, 6.
- **Nguyên tắc:** strangler pattern — chạy song song JSON và Postgres, backfill, cutover, rồi xoá JSON.

---

## 1. Hiện trạng

### 1.1. Data flow hiện tại

```text
API request
  → AuditStore.update()
    → mutate object trong Map
    → JSON.stringify(toàn bộ audits)
    → fs.writeFileSync(data/audits.json)   ← blocking, không atomic
  → response

AI call xong
  → AICache.setResponse()
    → mutate cache object
    → JSON.stringify(toàn bộ cache)
    → fs.writeFileSync(data/ai-cache.json) ← blocking, không atomic
```

### 1.2. Vấn đề định lượng

| Thành phần | Hiện tại | Hệ quả |
|---|---|---|
| `audits.json` | Toàn bộ audit, ghi mỗi mutation | O(n²) I/O; 50 MB file → 5 GB write/audit High |
| `ai-cache.json` | 2.000 entry/bucket, ghi mỗi set | 6–20 MB/write; hàng GB/audit |
| `orgs.json` | Atomic temp+rename | Tốt hơn nhưng vẫn single-instance |
| Locking | Không có | 2 process ghi đè nhau |
| Error handling | `catch {}` | Mất data âm thầm |
| Corruption | Parse lỗi → seed | Ghi đè data thật |
| Migration | Ad-hoc trong `load()` | Không rollback, không version |

### 1.3. Điều phải giữ

- `AuditRun` shape hiện tại vẫn dùng cho API/UI trong giai đoạn chuyển tiếp.
- `org_id` scoping.
- Failed response không vào mẫu số scoring.
- Human QA label được giữ khi reanalyze.
- Raw response + citation + analysis phải tái lập được báo cáo.

---

## 2. Target data model

### 2.1. Nguyên tắc

1. **Postgres là source of truth** cho metadata/score/status.
2. **Object storage** cho blob lớn: raw response, crawl HTML snapshot, PDF.
3. **Redis** cho cache TTL, session, rate limit, queue.
4. **Mọi bảng có `org_id`** (trừ bảng global như migrations).
5. **Soft delete** cho audit/brand/report.
6. **Immutable snapshot** cho report đã publish.
7. **Schema version + migration** có rollback.

### 2.2. Bảng đề xuất

| Bảng | Mục đích | Field chính |
|---|---|---|
| `organizations` | Tenant | `id`, `name`, `slug`, `plan`, `status`, `created_at` |
| `users` | Danh tính | `id`, `email`, `keycloak_sub`, `name`, `status` |
| `memberships` | User ↔ Org | `org_id`, `user_id`, `role`, `status`, `invited_at`, `accepted_at` |
| `brands` | Client/brand | `id`, `org_id`, `name`, `aliases`, `market`, `industry`, `business_type`, `status` |
| `brand_domains` | Domain của brand | `brand_id`, `domain`, `is_primary`, `verified_at` |
| `audits` | Một lần đo | `id`, `org_id`, `brand_id`, `status`, `level`, `created_by`, `deleted_at` |
| `audit_configs` | Snapshot config | `audit_id`, `config JSONB`, `schema_version`, `created_at` |
| `question_banks` | Bộ câu hỏi ổn định | `id`, `brand_id`, `version`, `status` |
| `questions` | Câu hỏi | `id`, `bank_id`, `text`, `text_vi`, `category`, `max_level`, `approved` |
| `audit_questions` | Câu hỏi dùng trong audit | `audit_id`, `question_id`, `snapshot JSONB` |
| `responses` | Raw response metadata | `id`, `audit_id`, `question_id`, `platform`, `model`, `run_index`, `status`, `raw_object_key`, `tokens_in`, `tokens_out`, `latency_ms`, `timestamp` |
| `analyses` | Classification | `response_id`, `analysis JSONB`, `confidence`, `reviewed`, `human_label JSONB` |
| `score_snapshots` | Điểm | `audit_id`, `scores JSONB`, `computed_at` |
| `action_items` | Action plan | `audit_id`, `code`, `title`, `priority`, `effort`, `status` |
| `reports` | Báo cáo | `id`, `audit_id`, `version`, `status`, `pdf_object_key`, `share_token`, `expires_at` |
| `report_snapshots` | Snapshot report | `report_id`, `snapshot JSONB`, `created_at` |
| `jobs` | Job queue | `id`, `org_id`, `audit_id`, `type`, `status`, `priority`, `attempts`, `max_attempts`, `idempotency_key`, `run_at`, `timeout_at`, `heartbeat_at`, `payload JSONB`, `result JSONB`, `error TEXT` |
| `job_attempts` | Lần chạy | `job_id`, `attempt`, `status`, `started_at`, `finished_at`, `error`, `worker_id` |
| `usage_ledger` | Chi phí | `id`, `org_id`, `audit_id`, `provider`, `model`, `tokens_in`, `tokens_out`, `search_calls`, `cost_usd`, `created_at` |
| `org_quotas` | Quota | `org_id`, `plan`, `monthly_audits`, `monthly_cost_usd`, `concurrent_audits`, `used_audits`, `used_cost_usd`, `period_start` |
| `audit_logs` | Audit trail | `id`, `org_id`, `actor_id`, `action`, `target_type`, `target_id`, `metadata JSONB`, `created_at` |
| `invitations` | Mời user | `id`, `org_id`, `email`, `role`, `token_hash`, `expires_at`, `accepted_at` |
| `notifications` | Thông báo | `id`, `user_id`, `org_id`, `type`, `payload`, `read_at`, `created_at` |
| `api_keys` | API access | `id`, `org_id`, `name`, `key_hash`, `scopes`, `last_used_at`, `revoked_at` |
| `webhooks` | Tích hợp | `id`, `org_id`, `url`, `events`, `secret`, `status` |
| `feature_flags` | Rollout | `key`, `org_id`, `enabled`, `payload` |

### 2.3. DDL sketch (Postgres)

```sql
create table organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  plan text not null default 'trial',
  status text not null default 'active',
  created_at timestamptz not null default now()
);

create table brands (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id),
  name text not null,
  aliases text[] not null default '{}',
  market text,
  industry text,
  business_type text,
  status text not null default 'active',
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index brands_org_idx on brands(org_id, created_at desc);

create table audits (
  id uuid primary key,
  org_id uuid not null references organizations(id),
  brand_id uuid references brands(id),
  status text not null,
  level text not null,
  created_by uuid references users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index audits_org_created_idx on audits(org_id, created_at desc);
create index audits_brand_created_idx on audits(org_id, brand_id, created_at desc);
create index audits_status_idx on audits(status) where deleted_at is null;

create table responses (
  id uuid primary key,
  audit_id uuid not null references audits(id),
  question_id text not null,
  platform text not null,
  model text not null,
  run_index int not null,
  status text not null,
  raw_object_key text,
  tokens_in int not null default 0,
  tokens_out int not null default 0,
  latency_ms int not null default 0,
  created_at timestamptz not null default now()
);
create index responses_audit_platform_idx on responses(audit_id, platform, status);
create index responses_audit_question_idx on responses(audit_id, question_id);

create table jobs (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  audit_id uuid,
  type text not null,
  status text not null default 'queued',
  priority int not null default 0,
  attempts int not null default 0,
  max_attempts int not null default 3,
  idempotency_key text not null,
  run_at timestamptz not null default now(),
  timeout_at timestamptz,
  heartbeat_at timestamptz,
  payload jsonb not null default '{}',
  result jsonb,
  error text,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz
);
create unique index jobs_idempotency_idx on jobs(idempotency_key);
create index jobs_queue_idx on jobs(status, run_at) where status in ('queued','running');
create index jobs_org_idx on jobs(org_id, status);

create table usage_ledger (
  id bigserial primary key,
  org_id uuid not null,
  audit_id uuid,
  provider text not null,
  model text not null,
  tokens_in int not null default 0,
  tokens_out int not null default 0,
  search_calls int not null default 0,
  cost_usd numeric(12,6) not null default 0,
  created_at timestamptz not null default now()
);
create index usage_org_period_idx on usage_ledger(org_id, created_at);
```

> DDL thực tế nên dùng Drizzle/Prisma migration, có `up`/`down`, không chỉnh tay production.

### 2.4. Partitioning

- `responses` partition theo `audit_id` hash hoặc theo tháng nếu > 10M row.
- `usage_ledger`, `audit_logs` partition theo tháng.
- `jobs` giữ 30–90 ngày; archive job cũ.
- Không partition `audits` ở giai đoạn đầu; index đủ.

### 2.5. Object storage layout

```text
s3://geospot-prod/
  org/<org_id>/
    audit/<audit_id>/
      crawl/<page_id>.json
      response/<response_id>.json
      report/<report_id>/<version>.pdf
      snapshot/<report_id>.json
```

- Raw response có thể 1–50 KB; nén gzip.
- Crawl HTML snapshot chỉ lưu 5–10 trang quan trọng để tái lập D1–D6.
- PDF lưu version, không overwrite.
- Lifecycle: raw 12–24 tháng; PDF theo hợp đồng.

---

## 3. Migration plan (JSON → Postgres)

### 3.1. Nguyên tắc

- **Không big-bang.** Chạy song song, dual-write, backfill, cutover.
- Mỗi bước có rollback.
- Không đổi API response trong giai đoạn migration; UI vẫn thấy shape cũ.
- Feature flag `DATA_BACKEND=json|postgres|dual`.

### 3.2. Các bước

| Bước | Việc | Exit criteria |
|---|---|---|
| M0 | Thêm `schema_version` cho JSON; backup | Có thể restore |
| M1 | Tạo Postgres schema + migration tool | `migrate up/down` pass |
| M2 | Repository interface (`AuditRepository`, `OrgRepository`, `CacheRepository`) | Code không gọi JSON trực tiếp ngoài repo |
| M3 | Dual-write: ghi JSON + Postgres; đọc JSON | Không lệch; log diff |
| M4 | Backfill audit/org/cache cũ | Count khớp; spot-check |
| M5 | Chuyển đọc sang Postgres; JSON chỉ backup | UI/API pass; latency OK |
| M6 | Tắt dual-write; archive JSON | Không còn write JSON |
| M7 | Xoá code JSON; cleanup | Test/build pass |

### 3.3. Backfill script

```text
for each audit in data/audits.json:
  upsert organization(org_id)
  upsert brand(domain, name)
  insert audit + config snapshot
  insert questions + responses metadata
  upload raw_response -> object storage
  insert analyses + scores + synthesis
  insert usage_ledger (nếu có token)
verify counts + checksum
```

- Idempotent: chạy lại không nhân đôi.
- Dry-run in staging trước.
- Log `audit_id` lỗi; không dừng toàn bộ.
- Rollback: flag `DATA_BACKEND=json`, giữ file gốc.

### 3.4. Compatibility

- `AuditRun` API shape giữ nguyên; repo map từ bảng.
- `config` JSONB giữ nguyên để tránh migration field-by-field.
- `responses` vẫn trả `raw_response` từ object storage khi cần; list/summary không tải raw.
- Cache key giữ nguyên hash; chỉ đổi backend.

---

## 4. Job architecture

### 4.1. Vì sao cần job

- Audit High 3 AI = 210 call, có thể 6–20 phút.
- API request không thể giữ kết nối lâu; Nginx 600s.
- Restart/scale cần resume.
- User cần cancel/retry/progress.

### 4.2. Job types

| Type | Input | Output | Timeout |
|---|---|---|---|
| `crawl` | audit_id, url, max_pages | technical result | 10 phút |
| `detect_identity` | audit_id | brand/market/industry | 2 phút |
| `generate_questions` | audit_id, config | questions | 3 phút |
| `collect_response` | audit_id, question_id, platform, run_index | response | 3 phút |
| `analyze_response` | response_id | analysis | 2 phút |
| `score` | audit_id | scores | 1 phút |
| `synthesize` | audit_id | synthesis | 3 phút |
| `render_report` | audit_id, version | PDF object | 5 phút |
| `send_notification` | user_id, event | - | 1 phút |
| `retention_cleanup` | org_id/date | - | 30 phút |

### 4.3. State machine

```text
queued
  → running
      → succeeded
      → failed (retryable → queued với backoff)
      → failed (permanent)
      → cancelled
  → cancelled (trước khi chạy)
```

- `attempts++` mỗi lần chạy.
- `heartbeat_at` cập nhật mỗi 30s.
- Watchdog quét job `running` quá `timeout_at` hoặc heartbeat cũ → `failed` + retry/alert.
- `cancel_requested` kiểm tra giữa các task.

### 4.4. Retry policy

| Lỗi | Retry? | Backoff |
|---|---|---|
| 429 rate limit | Có | theo `Retry-After` + jitter |
| 5xx/network | Có | 1.5s → 3s → 6s, tối đa 3 |
| Timeout | Có | 1 lần, sau đó fail |
| 401/403/quota | Không | fail ngay, alert |
| Invalid input | Không | fail ngay |
| DB deadlock | Có | 1 lần |

- Không retry nếu đã tiêu tiền (search call) mà không có cache.
- Retry phải idempotent: `collect_response` kiểm tra response đã tồn tại chưa.

### 4.5. Concurrency

- Global: `WORKER_CONCURRENCY` (ví dụ 8).
- Per org: `ORG_CONCURRENCY` (ví dụ 2 audit, 4 call).
- Per provider: token bucket RPM/TPM.
- Per audit: 4 call (giữ như hiện tại).
- Priority: audit trả phí > trial; retry > new.

### 4.6. Idempotency

- `collect_response`: `hash(audit_id, question_id, platform, run_index, model, prompt_version)`.
- `crawl`: `hash(audit_id, url, max_pages, date)`.
- `run`: `Idempotency-Key` từ client; nếu trùng trả job cũ.
- `report`: `hash(audit_id, report_version)`.

### 4.7. Progress & SSE

- Redis key `audit:{id}:progress` = `{completed,total,step,message,updated_at}`.
- Worker cập nhật mỗi task xong.
- API SSE đọc Redis/DB, đẩy event:
  ```text
  event: progress
  data: {"status":"collecting","completed":42,"total":210,"step":"collect"}
  ```
- Khi xong: `event: done` + summary.
- Fallback polling 10s nếu SSE không khả dụng.

---

## 5. Cache architecture

### 5.1. Redis keys

| Key | TTL | Value |
|---|---|---|
| `resp:{hash}` | 24h | `AIResponseRecord` (hoặc object key) |
| `class:{hash}` | 24h | `ResponseAnalysis` |
| `questions:{hash}` | 7d | `AuditQuestion[]` |
| `blueprint:{hash}` | 24h | `ReportBlueprint` |
| `probe:{url}` | 30m | `{status, finalUrl}` |
| `session:{sid}` | 8h | session user |
| `ratelimit:{org}:{bucket}` | 1m | counter |
| `lock:{key}` | 30s | worker lock |
| `audit:{id}:progress` | 1h | progress |

### 5.2. Coalescing

- Trước khi gọi provider, `SETNX lock:{hash}`.
- Nếu lock đã có, chờ cache hoặc subscribe; tránh 2 audit cùng gọi.
- Nếu lock hết hạn mà không có cache, gọi lại.

### 5.3. Cache invalidation

- `fresh=true` bypass response cache.
- Đổi model/prompt/level → key version tăng.
- Không cache response lỗi.
- Không cache dữ liệu cross-org.

---

## 6. Acceptance criteria & test matrix

| Test | Kỳ vọng |
|---|---|
| Corrupt `audits.json` | Không mất file; quarantine; readiness degraded |
| Disk full | Mutation fail rõ; alert; không silent |
| Restart giữa collect | Job resume; không gọi lại response đã có |
| Cancel | Job dừng ≤ 30s; status cancelled |
| Timeout provider | Job fail ≤ 2 phút; alert |
| 2 request run cùng audit | Chỉ 1 job; request 2 trả job cũ |
| Backfill 1.000 audit | Count khớp; không duplicate |
| Dual-write diff | 0 diff sau 24h |
| Cutover | UI/API pass; latency p95 < 500ms |
| Rollback | Flag JSON hoạt động trong ≤ 5 phút |
| Object storage down | Audit fail rõ; retry; không mất metadata |
| Job queue down | API trả 503; không nhận việc mới |

---

## 7. Runbook notes

- **Job stuck:** kiểm tra `jobs` status/heartbeat; cancel; requeue; kiểm tra provider.
- **DB failover:** app reconnect; job retry; kiểm tra replica lag.
- **Redis down:** session fallback? Không; API 503; ưu tiên restore.
- **Object storage down:** collect fail; retry; không mark audit done.
- **Migration fail:** rollback migration; flag `DATA_BACKEND=json`; restore backup.
- **Backfill sai:** dừng, xoá data mới theo `migration_run_id`, chạy lại.

---

## 8. Kết luận

Data/job là **nền móng**. Nếu chỉ làm được một phần, hãy làm theo thứ tự:

1. Atomic write + backup + quarantine (1–3 ngày).
2. Timeout + watchdog + cancel (3–5 ngày).
3. Postgres + queue + worker (3–6 tuần).
4. Object storage + retention (1–2 tuần).

Không nên thêm tính năng AI/product mới trước khi 1–2 xong.
