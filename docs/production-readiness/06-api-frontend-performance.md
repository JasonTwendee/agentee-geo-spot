# 06 — API & Frontend Performance

- **Mục tiêu:** giảm tải API/frontend, loại bỏ polling nặng, chuẩn hóa API contract, nâng chất lượng báo cáo.
- **Liên quan:** P0-03, P1-04, P1-14, P2-03, P2-04; phase 4.
- **Baseline:** bundle 1.37 MB minified / 395.85 KB gzip; poll mỗi 1.8 giây × 3 request; payload audit High 0.5–1 MB.

---

## 1. API hiện tại

### 1.1. Danh sách endpoint

| Method | Path | Auth | Ghi chú |
|---|---|---|---|
| GET | `/api/health` | Public | Trả capabilities |
| GET | `/api/me` | Session | User + org |
| POST | `/api/me/org` | Super admin | Switch org |
| GET | `/api/admin/orgs` | Super admin | List org |
| POST | `/api/admin/orgs` | Super admin | Create org + admin |
| GET | `/api/admin/users` | Org admin | List member |
| POST | `/api/admin/users` | Org admin | Create member |
| PATCH | `/api/admin/users/:id` | Org admin | Status/role |
| POST | `/api/admin/users/:id/reset-password` | Org admin | Reset |
| GET | `/api/audits` | Session | List, full summary |
| GET | `/api/audits/:id` | Session | Full audit |
| POST | `/api/report-blueprint` | Session | LLM blueprint |
| POST | `/api/audits` | Session | Create |
| POST | `/api/audits/:id/crawl` | Session | Re-crawl |
| POST | `/api/audits/:id/technical/recrawl` | Session | Sync long |
| POST | `/api/audits/:id/translate-content` | Session | Sync long |
| POST | `/api/audits/:id/questions/generate` | Session | Sync long |
| PUT | `/api/audits/:id/questions` | Session | Replace all |
| POST | `/api/audits/:id/questions/translate` | Session | Sync |
| POST | `/api/audits/:id/run` | Session | Start |
| POST | `/api/audits/:id/reanalyze` | Session | Sync long |
| POST | `/api/audits/:id/qa` | Session | Human label |
| POST | `/api/audits/:id/fork-platforms` | Session | Fork subset |
| POST | `/api/audits/:id/synthesize` | Session | Sync long |
| DELETE | `/api/audits/:id` | Session | Hard delete |

### 1.2. Vấn đề

- Không version; breaking change khó.
- Không pagination; list trả tất cả audit.
- Detail trả toàn bộ raw response.
- `PUT /questions` replace toàn bộ → mất edit nếu 2 tab.
- Long-running endpoint giữ HTTP 600s.
- Không idempotency key.
- Không chuẩn error code; message tiếng Việt tự do.
- Không OpenAPI.
- Không rate limit theo user/org.
- Không ETag.

---

## 2. API đích

### 2.1. Versioning

```text
/api/v1/*
```

- Giữ `/api/*` alias trong 1 release; sau đó redirect/remove.
- Deprecation header: `Sunset`, `Link: <...>; rel="deprecation"`.

### 2.2. Pagination

```http
GET /api/v1/audits?limit=50&cursor=eyJjcmVhdGVkX2F0IjoiLi4uIiwiaWQiOiIuLi4ifQ
```

```json
{
  "items": [],
  "next_cursor": "...",
  "has_more": true
}
```

- Cursor dựa trên `(created_at, id)`.
- Default 20, max 100.
- Search: `?q=brand` (brand/domain), `?status=done`, `?level=high`, `?from=&to=`.
- Sort: `created_at:desc` mặc định.

### 2.3. Summary vs detail

**Summary** (dùng cho list/poll/SSE):

```json
{
  "id": "audit-...",
  "brand_id": "...",
  "brand_name": "...",
  "status": "collecting",
  "progress": { "step": "collect", "completed": 42, "total": 210 },
  "scores": { "geo_total": 61.2, "technical": 82, "visibility": 48 },
  "counts": { "questions": 25, "responses": 75, "valid": 70 },
  "cost_usd": 0.84,
  "created_at": "...",
  "updated_at": "..."
}
```

**Detail** (khi mở tab):

- `GET /api/v1/audits/:id/summary`
- `GET /api/v1/audits/:id/technical`
- `GET /api/v1/audits/:id/questions`
- `GET /api/v1/audits/:id/responses?platform=&status=&cursor=`
- `GET /api/v1/audits/:id/scores`
- `GET /api/v1/audits/:id/synthesis`
- `GET /api/v1/audits/:id/report`

### 2.4. SSE

```http
GET /api/v1/audits/:id/events
Accept: text/event-stream
```

```text
event: progress
data: {"step":"collect","completed":42,"total":210}

event: status
data: {"status":"analyzing"}

event: done
data: {"status":"done","geo_total":61.2}
```

- Server đọc Redis `audit:{id}:progress` + DB status.
- Heartbeat 15s.
- Client fallback polling 10s nếu SSE lỗi 3 lần.
- Chỉ mở SSE khi tab visible.

### 2.5. Idempotency

```http
POST /api/v1/audits
Idempotency-Key: <uuid>
```

- Lưu key + response 24h.
- Nếu trùng: trả response cũ (201/202) + header `Idempotent-Replayed: true`.
- Áp dụng cho create/run/report.

### 2.6. Error format

```json
{
  "error": {
    "code": "AUDIT_QUOTA_EXCEEDED",
    "message": "Bạn đã dùng hết quota tháng này.",
    "details": { "limit": 50, "used": 50 },
    "request_id": "req_..."
  }
}
```

- `code` ổn định; frontend map message.
- Không trả stack trace/raw provider error.
- `request_id` trace được.

### 2.7. Rate limit

| Bucket | Giới hạn | Ghi chú |
|---|---|---|
| Auth login | 10/phút/IP | Nginx/Keycloak |
| API read | 300/phút/user | Không theo IP |
| API write | 60/phút/user | |
| Audit create | 10/giờ/org | Theo plan |
| Audit run | 5/giờ/org | |
| AI-triggering | theo quota | |
| SSE | 1 connection/audit/tab | |

- Trả `429` + `Retry-After`.
- Không dùng rate limit 300r/m/IP cho toàn bộ.

### 2.8. OpenAPI

- Spec 3.1 generate từ zod schema.
- `/api/v1/openapi.json`.
- SDK client (optional) cho agency.

---

## 3. Polling math & fix

### 3.1. Hiện tại

```text
Mỗi poll:
  1) GET /api/audits/:id   (full audit)
  2) GET /api/audits       (list + spend)
  3) GET /api/health       (capabilities)

Chu kỳ: 1.8 giây
=> 100 request/phút/tab
=> 3 tab = 300 request/phút = giới hạn Nginx/IP
```

### 3.2. Payload

| Audit | Response | Payload ước tính |
|---|---:|---:|
| Low 2 AI | 20 | 100–200 KB |
| Medium 3 AI | 75 | 300–500 KB |
| High 3 AI | 210 | 0.5–1 MB |

- 33 poll/phút × 0.5 MB = **16.5 MB/phút/tab** uncompressed.
- Gzip 5× → ~3.3 MB/phút/tab.
- 10 tab → 33 MB/phút.

### 3.3. Sau fix

- SSE event ~200 bytes, 1–5 event/giây khi chạy → < 10 KB/phút.
- Summary ~2 KB khi mở tab.
- Detail tải 1 lần, pagination response 50 item/lần.
- Mục tiêu: **< 10 request/phút/tab**, **< 20 KB/payload cập nhật**.

---

## 4. Frontend performance

### 4.1. Hiện tại

- Bundle 1.37 MB minified / 395.85 KB gzip.
- `html2canvas` + `jspdf` load upfront (~350 KB).
- Không React Router; tab state mất khi reload.
- Không ErrorBoundary.
- `EvidenceQATab` render toàn bộ response (210 row) + accordion.
- `OverviewTab` 695 dòng, `ReportPdfTab` 1.183 dòng.
- Không virtualization.
- Mobile table bị bóp (UI audit).

### 4.2. Đề xuất

| Việc | Lợi ích |
|---|---|
| Lazy import PDF libs khi bấm export | Giảm initial bundle ~350 KB |
| Code split theo tab | Giảm initial JS |
| React Router + URL state | Deep link, back/forward |
| ErrorBoundary + fallback UI | Không trắng trang |
| Virtualize Evidence/Questions | Render 210 row mượt |
| Skeleton loading | Cảm giác nhanh |
| `visibilitychange` dừng poll/SSE | Tiết kiệm |
| Cache summary 30s | Giảm request |
| Optimistic update cho QA/approve | UX |
| Keyboard/focus/ARIA audit | WCAG |

### 4.3. Mục tiêu

- Initial JS < 300 KB gzip (không gồm PDF chunk).
- LCP < 2.5s trên 4G.
- Lighthouse Performance ≥ 90 desktop, ≥ 80 mobile.
- Không lỗi a11y critical (axe).
- 210 response render < 300ms.

---

## 5. Report/PDF

### 5.1. Hiện tại

- Client-side `html2canvas` → raster.
- 2.4–3.6 MB.
- Không search/copy text.
- Không share link.
- Không white-label.
- Phụ thuộc trình duyệt/RAM.

### 5.2. Target

```text
POST /api/v1/audits/:id/report
  → job render_report
  → Playwright page.pdf({ format: 'A4', printBackground: true })
  → object storage
  → report record (version, share_token)

GET /api/v1/reports/:id/pdf
GET /api/v1/share/:token  (public, read-only)
```

- PDF < 2 MB, text searchable.
- Share link expiry 7/30/90 ngày; password optional.
- White-label: logo, màu, footer, domain.
- Report snapshot: config, model, prompt version, scores, disclaimer.
- Không render từ live audit; dùng snapshot.

### 5.3. Acceptance

- [ ] PDF server-side, text searchable.
- [ ] Share link hoạt động không cần login.
- [ ] Revoke link.
- [ ] White-label logo/màu.
- [ ] Report version immutable.

---

## 6. UX cho trạng thái dài

- Pipeline banner hiển thị bước + thời gian dự kiến + progress.
- Nút **Dừng đo** (cancel).
- Nút **Thử lại** (retry) khi fail.
- Hiển thị lỗi provider cụ thể nhưng thân thiện.
- Thông báo khi audit xong (in-app + email).
- Không poll khi tab ẩn.
- Hiển thị “Đo lúc …”, model, level, platforms.
- Cảnh báo khi so sánh khác level/platform/model.

---

## 7. Acceptance criteria tổng

- [ ] SSE hoạt động; fallback polling 10s.
- [ ] 50 tab đồng thời không 503.
- [ ] Payload cập nhật < 20 KB.
- [ ] List 1.000 audit < 500ms.
- [ ] Initial bundle < 300 KB gzip.
- [ ] PDF server-side < 2 MB, searchable.
- [ ] Share link + revoke.
- [ ] Error format chuẩn + request ID.
- [ ] OpenAPI spec.
- [ ] Rate limit theo user/org.

---

## 8. Kết luận

API/frontend không phải blocker số 1, nhưng là **trải nghiệm** và **chi phí vận hành**. Ưu tiên:

1. SSE + summary + pagination (P0-03/P1-04).
2. Rate limit theo user (P0-03).
3. Lazy PDF + ErrorBoundary + virtualize (P1-14).
4. Server PDF + share link (P1-03).
5. Router + a11y (P2-04).

Không làm redesign UI lớn trước khi data/job ổn định.
