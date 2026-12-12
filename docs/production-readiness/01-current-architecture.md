# 01 — Current Architecture Assessment

- **Ngày:** 2026-12-03
- **Phạm vi:** codebase tại thời điểm đánh giá
- **Liên quan:** [`README.md`](README.md) · [`02-issue-register.md`](02-issue-register.md)

---

## 1. Tóm tắt kiến trúc

GEOSpot là một **modular monolith** chạy trong **một Node process**:

- Express 4 vừa phục vụ JSON API, vừa serve React SPA (Vite middleware ở dev, `dist/` ở production).
- Toàn bộ audit state nằm trong bộ nhớ và được mirror ra **ba file JSON**.
- Pipeline crawl/collect/analyze/score/report chạy bằng promise trong chính process API.
- Frontend poll API mỗi 1.8 giây để cập nhật tiến trình.
- Auth dùng Keycloak OIDC qua BFF cookie session.
- Deploy bằng Docker Compose trên một VM GCP, Nginx đứng trước, Keycloak + Postgres chạy stack riêng trên cùng VM.

```text
┌──────────────────────────────────────────────────────────────────────┐
│ Browser (React 19 SPA)                                               │
│  - 7 tab: Tiến trình / Tổng quan / Kỹ thuật / Câu hỏi / Bằng chứng  │
│    / Kế hoạch / Báo cáo PDF                                          │
│  - Poll GET /api/audits/:id mỗi 1.8 giây khi audit đang chạy           │
└───────────────────────────────┬──────────────────────────────────────┘
                                │ HTTPS
                                ▼
┌──────────────────────────────────────────────────────────────────────┐
│ Nginx (TLS, gzip, rate limit 300r/m/IP, security headers)            │
│  ├── /realms, /resources, /js, /login-actions ──► Keycloak   │
│  └── / ────────────────────────────────────────────────► App :3000   │
└───────────────────────────────┬──────────────────────────────────────┘
                                │
                                ▼
┌──────────────────────────────────────────────────────────────────────┐
│ Node 24 / Express 4 — SINGLE PROCESS                                 │
│                                                                      │
│  HTTP layer (server.ts)                                              │
│   ├── /auth/*            OIDC login/callback/logout                 │
│   ├── /api/me            user + org                                  │
│   ├── /api/admin/*       org/user management                         │
│   ├── /api/audits/*      CRUD + run + reanalyze + QA                 │
│   └── static SPA         dist/ (prod) hoặc Vite (dev)                │
│                                                                      │
│  Domain / orchestration                                              │
│   ├── AuditStore         Map + data/audits.json                      │
│   ├── AICacheStore       Map + data/ai-cache.json                    │
│   ├── OrgStore           Map + data/orgs.json                        │
│   ├── Pipeline           crawl → questions → collect → analyze       │
│   │                      → score → synthesize                        │
│   ├── Crawler            fetch + cheerio, D1–D6                      │
│   └── AI clients         Gemini/OpenAI/Anthropic/DeepSeek            │
│                                                                      │
│  External                                                           │
│   ├── AI providers (web search)                                     │
│   ├── DataForSEO Google Maps                                        │
│   └── Target websites (crawl + citation probe)                      │
└──────────────────────────────────────────────────────────────────────┘
                                │
                                ▼
┌──────────────────────────────────────────────────────────────────────┐
│ Persistence                                                          │
│  data/audits.json    — toàn bộ audit + raw response + scores         │
│  data/ai-cache.json  — response/classification/blueprint cache       │
│  data/orgs.json      — organization + member                         │
│  Docker volume data volume                                │
└──────────────────────────────────────────────────────────────────────┘
```

---

## 2. Stack & dependency

| Lớp | Công nghệ | Version | Vai trò |
|---|---|---|---|
| Runtime | Node.js | 24 (prod); local 20.19.4 | Chạy server |
| API | Express | ^4.21.2 | JSON API + static host |
| Frontend | React | ^19.0.1 | SPA |
| Bundler | Vite | ^8.3.0 | Dev middleware + build |
| Styling | Tailwind CSS | ^4.3.3 | UI |
| Language | TypeScript | ^7.0.2 | `tsc --noEmit` |
| Crawler | cheerio | ^1.2.0 | Parse HTML |
| AI SDK | @google/genai | ^3.6.1 | Gemini |
| AI REST | fetch | native | OpenAI/Anthropic/DeepSeek |
| Auth | openid-client + cookie-session | ^6.9.1 / ^2.1.1 | OIDC BFF |
| PDF | jspdf + html2canvas-pro | ^4.2.1 / ^2.6.4 | Client-side raster PDF |
| Test | node:test qua tsx | - | 107 unit test |
| Proxy | Nginx | stable-alpine | TLS/rate limit/proxy |
| Deploy | Docker Compose, GHCR, GCP VM | - | Production |

**Runtime dependencies production:** `express`, `cheerio`, `@google/genai`, `dotenv`, `openid-client`, `cookie-session`.

---

## 3. Trách nhiệm từng module

| Module | Path | Trách nhiệm | Ghi chú |
|---|---|---|---|
| API entrypoint | `server.ts` | Route, auth guards, validation, background kickoff, JSON error, static host | 872 dòng, trộn nhiều tầng |
| Audit store | `server/store.ts` | Audit CRUD, JSON persistence, toàn bộ pipeline orchestration, resume, fork, QA | 994 dòng |
| Crawler | `server/crawler.ts` | robots/sitemap, fetch HTML, parse, D1–D6 | 1.082 dòng |
| AI clients | `server/aiClients.ts` | 4 provider, prompt, collection, classification, synthesis, blueprint | 2.613 dòng |
| AI helpers | `server/aiHelpers.ts` | Fallback, error classification, prompt builder, Anthropic parser | 617 dòng |
| AI cache | `server/aiCache.ts` | 24h disk cache | 180 dòng |
| Citation resolver | `server/citationResolver.ts` | Unwrap redirect, probe link, clean URL | 243 dòng |
| URL security | `server/urlSecurity.ts` | SSRF guard | 156 dòng |
| Auth | `server/auth.ts` | OIDC BFF, session, guards | 391 dòng |
| Org store | `server/orgStore.ts` | Org/member JSON | 288 dòng |
| Keycloak admin | `server/keycloakAdmin.ts` | User provisioning qua Admin API | 189 dòng |
| Tenancy | `server/tenancy.ts` | Cross-org check | 11 dòng |
| Seed | `server/seedData.ts` | Sample Twendee | 824 dòng |
| Scoring | `src/lib/scoring.ts` | GEO score, branded/unbranded, competitor, QA | 726 dòng |
| IAB | `src/lib/iab.ts` | 4P metrics + measurement grade | 226 dòng |
| Brands | `src/lib/brands.ts` | Group audit theo domain ở client | Brand không phải entity server |
| PDF | `src/lib/pdfExport.ts` | DOM → canvas → PDF | Raster |
| UI shell | `src/App.tsx` | State, polling, tab, actions | 886 dòng |
| Report | `src/components/ReportPdfTab.tsx` | A4 report | 1.183 dòng |

---

## 4. Luồng nghiệp vụ hiện tại

### 4.1. Tạo audit

```text
NewAuditModal (URL + level + platforms)
  → POST /api/audits
    → validatePublicUrl (DNS + private IP check)
    → normalizeAuditLevel + platform cap
    → auditStore.create(status=created, org_id từ session)
    → void executeCrawlAndQuestionsPipeline(id)
    → 201 { audit, cost_estimate }
```

### 4.2. Crawl + sinh câu hỏi

```text
status=crawling
  → robots.txt (7s timeout)
  → sitemap.xml / sitemap_index.xml (8s)
  → crawl tối đa 10/20/30 trang, batch 4
  → parse HTML + D1–D6 (deterministic)
  → DataForSEO Google Maps (local business, 25s timeout)
  → detectSiteIdentityWithLLM (fallback heuristic)
  → generateQuestionsWithLLM (cache 7 ngày)
status=awaiting_approval
```

### 4.3. Chạy đo AI

```text
PUT /questions (duyệt/sửa)
  → POST /run
    → activePipelines guard (per process)
    → tasks = questions × platforms × repeat
    → concurrency 4
    → mỗi task:
        cache lookup 24h
        → provider call (web search)
        → citation resolver (HEAD/GET)
        → AIResponseRecord
    → status=analyzing
    → classify từng response (cache + deterministic fallback)
    → High: selective retry 10 câu ×2
    → status=scoring
    → computeAuditScores
    → translateAuditContent
    → synthesizeActionPlanWithLLM
    → status=done/partial/failed
```

### 4.4. Auth

```text
GET /auth/login
  → OIDC discovery
  → state + nonce + PKCE
  → redirect Keycloak

GET /auth/callback
  → authorizationCodeGrant
  → claims (sub, email, realm roles)
  → resolveMember (sub → email fallback)
  → session.user = { sub, email, org_id, org_role, is_super_admin }
  → session auth token = OIDC token
  → redirect

Mọi /api/* (trừ /api/health, /auth/*)
  → requireApiAuth
  → route tự kiểm tra canAccessAudit(run, user.org_id)
```

---

## 5. Data model hiện tại

### 5.1. `AuditRun`

| Field | Ý nghĩa |
|---|---|
| `id` | `audit-<timestamp>-<random>` |
| `org_id` | Tenant |
| `is_sample` | Sample data |
| `config` | URL, brand, aliases, competitors, market, industry, level, platforms, crawl pages |
| `status` | created/crawling/questions_ready/awaiting_approval/collecting/analyzing/scoring/reporting/done/failed/partial |
| `progress_message` | Text cho UI |
| `error_message` | Lỗi |
| `created_at`, `updated_at` | Timestamp |
| `blueprint` | Report blueprint |
| `technical` | D1–D6 + pages + local business |
| `questions` | Danh sách câu hỏi |
| `responses` | Raw AI response + citations + analysis |
| `scores` | GEO/visibility/competitor/telemetry |
| `synthesis` | Executive summary + action plan |

### 5.2. Storage

| File | Format | Ghi chú |
|---|---|---|
| `data/audits.json` | `AuditRun[]` | Ghi lại toàn bộ mỗi mutation; không atomic; load lỗi → seed |
| `data/ai-cache.json` | `{responses, classifications, blueprints, questions}` | 2.000 entry/bucket; ghi lại toàn bộ mỗi set |
| `data/orgs.json` | `{organizations, members}` | Có atomic temp+rename; load lỗi → seed |

### 5.3. Quan hệ

- `Organization 1—N Member`
- `Organization 1—N AuditRun`
- `AuditRun 1—N Question`
- `AuditRun 1—N Response`
- `Response 1—1 Analysis`
- `AuditRun 1—1 Scores`
- `AuditRun 1—1 Synthesis`
- **Brand không phải entity**: brand được derive từ `website_url` ở client (`src/lib/brands.ts`).

---

## 6. Deployment hiện tại

| Thành phần | Hiện trạng |
|---|---|
| Compute | GCP Compute Engine (standard VM), region |
| App | Docker Compose `app` + `nginx` |
| Keycloak | Stack riêng (`keycloak path`), Keycloak + Postgres |
| Data | Bind mount `data path` (audits/cache/orgs) |
| Image | GHCR `ghcr.io/...:latest` + SHA tag |
| CI | GitHub Actions: `npm ci && npm run verify` → build/push image |
| Deploy | VM boot pull `latest`; `update.sh` để deploy ngay; rollback bằng SHA |
| Uptime | VM schedule theo lịch vận hành |
| Health | Docker healthcheck `/api/health` + systemd timer 2 phút |
| TLS | Let's Encrypt certbot + Nginx |
| Backup | Snapshot daily + export JSON weekly (docs; chưa automation trong repo) |

---

## 7. Những điểm mạnh kiến trúc

1. **Deterministic-first:** scoring, brand mention, domain match, IAB đều là code thuần; LLM không quyết định số phận.
2. **Tenancy có ý thức:** `org_id` từ session, route check, cache key theo org.
3. **SSRF guard:** validate URL + redirect từng hop + chặn private IP.
4. **OIDC BFF:** access token không lộ ra JS; PKCE/state/nonce đầy đủ.
5. **Cost-aware AI:** cache, selective retry, prompt caching, fallback provider.
6. **Operational basics:** Docker non-root, healthcheck, GHCR, CI verify, backup docs.
7. **Documentation:** `docs/ai`, `deploy/`, `HANDOFF`, `UI-AUDIT`, `DEMO_PACKET` — tốt hơn mặt bằng chung.

---

## 8. Rủi ro kiến trúc (map sang issue register)

| Rủi ro | Issue | Mức |
|---|---|---|
| Mất dữ liệu do JSON file | P0-01 | P0 |
| Audit treo/đốt tiền do job in-process | P0-02, P0-07 | P0 |
| Nghẽn polling/rate limit | P0-03 | P0 |
| Session/role/revocation | P0-04 | P0 |
| Cost abuse | P0-05 | P0 |
| SSRF/DoS | P0-06 | P0 |
| Backup/availability | P0-08 | P0 |
| Hard delete/report reproducibility | P0-09 | P0 |
| Dual source org | P0-10 | P0 |
| Không có brand entity | P1-01 | P1 |
| Không scheduling/alerts | P1-02 | P1 |
| Report/PDF/share | P1-03 | P1 |
| API pagination | P1-04 | P1 |
| Observability | P1-05 | P1 |
| Testing/CI | P1-06 | P1 |
| Type/validation | P1-07 | P1 |
| API versioning | P1-08 | P1 |
| i18n | P1-09 | P1 |
| RBAC/invitation | P1-10 | P1 |
| Billing | P1-11 | P1 |
| Methodology | P1-12 | P1 |
| Crawler coverage | P1-13 | P1 |
| Frontend perf | P1-14 | P1 |

---

## 9. Invariant không được phá

Trích từ `docs/ai/protected-files.md`:

1. Không hardcode API key.
2. Mọi URL user nhập phải qua `validatePublicUrl` / `safeFetchPublicUrl`.
3. `/api/*` luôn trả JSON, kể cả lỗi.
4. Failed AI call không được vào mẫu số scoring.
5. Giữ human QA label khi reanalyze/recompute.
6. Không để LLM quyết định name/domain match.
7. Không publish port 3000 hoặc bypass OIDC.
8. Không tin `org_id` từ client.
9. Không bake `.env`, `data/`, `.htpasswd` vào image.

---

## 10. Kết luận

Kiến trúc hiện tại **đủ tốt cho pilot**, nhưng **không đủ cho SaaS multi-tenant**. Nút thắt lớn nhất không phải AI/UI mà là **data layer, job layer và vận hành**. Ba việc đầu tiên nên làm:

1. Làm cho data không thể mất (atomic + backup + quarantine + Postgres).
2. Làm cho job không thể treo (timeout + watchdog + cancel + queue).
3. Làm cho người dùng không tự bóp nghẹt hệ thống (SSE + pagination + rate limit theo user).

Các hạng mục còn lại được mô tả trong [`02-issue-register.md`](02-issue-register.md) và plan triển khai.
