# 10 — Product Features for Real Users

- **Mục tiêu:** liệt kê tính năng cần có để bán cho agency/khách hàng thật, chia theo mức ưu tiên.
- **Liên quan:** P1-01, P1-02, P1-03, P1-08, P1-09, P1-10, P1-11, P1-12, P1-13; phase 7.
- **Nguyên tắc:** chỉ build tính năng khi data/job/security đã đủ ổn (P0 xong).

---

## 1. Hiện trạng sản phẩm

### 1.1. Đang có

- Tạo audit bằng URL + Low/Medium/High.
- Auto-detect brand/market/industry.
- Crawl D1–D6.
- Sinh/duyệt câu hỏi.
- 4 AI provider + cache.
- Scoring GEO/IAB/competitor.
- Evidence + human QA.
- Action plan + PDF.
- Brand progress (group theo domain ở client).
- Org/member cơ bản + OIDC.

### 1.2. Thiếu cho người dùng thật

| Nhóm | Thiếu |
|---|---|
| Brand | Entity, edit identity, merge domain, owner, archive |
| Monitoring | Schedule, alert, notification |
| Report | Share link, client portal, white-label, server PDF |
| Team | Invitation, role theo brand, MFA, audit log |
| Business | Plan, quota, billing, usage |
| Integration | API key, webhook, CSV export |
| Methodology | Stable question bank, benchmark, hallucination, QA sampling |
| Language | vi/en, timezone |
| Crawler | CSR/Playwright, PDF, llms.txt, CWV |

---

## 2. Must-have trước khi onboard 20–50 khách

### F-01 — Brand/Client management

**Vấn đề:** brand chỉ là domain key ở client; AI detect sai không sửa được; multi-domain client bị tách.

**Yêu cầu:**

- CRUD brand: name, aliases, market, industry, business_type, status.
- `brand_domains` nhiều domain/subdomain; primary domain.
- Sửa competitor list; thêm/xóa.
- Merge 2 brand; split domain.
- Archive/restore.
- Gán owner/tags/notes.
- Audit gắn `brand_id`; audit cũ migrate.

**Acceptance:**

- [ ] Sửa brand name → audit mới dùng tên mới; audit cũ giữ snapshot.
- [ ] Merge domain → progress history gộp đúng.
- [ ] Competitor sửa được; scoring dùng list mới.
- [ ] Archive không xóa data.

**Effort:** L · **Phase:** 7 · **Depends:** P0-01.

### F-02 — Scheduling & monitoring

**Vấn đề:** “theo dõi GEO” nhưng phải chạy tay; không alert.

**Yêu cầu:**

- Schedule weekly/monthly per brand.
- Chọn level/platforms.
- Tự tạo audit + chạy.
- Alert: score drop > X, competitor overtake, audit fail.
- Email/in-app/Slack/Zalo.
- Unsubscribe/preferences.

**Acceptance:**

- [ ] Tạo lịch; chạy đúng giờ; retry nếu fail.
- [ ] Alert khi score giảm > 5 điểm.
- [ ] Notification có link tới audit.
- [ ] Không gửi trùng.

**Effort:** L · **Phase:** 7 · **Depends:** P0-02, P0-05.

### F-03 — Report sharing & client portal

**Vấn đề:** PDF raster, không share, không white-label.

**Yêu cầu:**

- Server-side PDF vector.
- Share link signed, expiry, optional password.
- Read-only report page không cần login.
- White-label: logo, màu, footer, domain.
- Report version immutable.
- Revoke link.

**Acceptance:**

- [ ] PDF < 2 MB, searchable.
- [ ] Share link mở được trên mobile.
- [ ] Revoke → 404.
- [ ] Logo/màu đúng.
- [ ] Report không đổi khi audit update.

**Effort:** L · **Phase:** 7 · **Depends:** P0-09.

### F-04 — Team & RBAC

**Vấn đề:** mọi member thấy mọi brand; không invitation/MFA.

**Yêu cầu:**

- Invitation email + accept.
- Role org_owner/org_admin/org_member/brand_manager/brand_viewer.
- Brand-level access.
- MFA admin.
- Audit log.
- Soft delete/restore.

**Acceptance:**

- [ ] Mời user; accept; role đúng.
- [ ] Brand viewer không thấy brand khác.
- [ ] Admin action có audit log.
- [ ] Disable user → mất quyền ≤ 60s.

**Effort:** L · **Phase:** 7 · **Depends:** P0-04, P0-10.

### F-05 — Usage & billing

**Vấn đề:** không quota/plan/invoice.

**Yêu cầu:**

- Plan: trial/starter/growth/agency/enterprise.
- Seat + audit quota + cost cap.
- Usage dashboard.
- Stripe subscription/invoice.
- Upgrade/downgrade.
- Overage policy.

**Acceptance:**

- [ ] Tạo plan; giới hạn audit.
- [ ] Usage hiển thị đúng.
- [ ] Invoice phát hành.
- [ ] Vượt quota → 402 + upgrade.

**Effort:** L · **Phase:** 7 · **Depends:** P0-05.

### F-06 — Job control UX

**Vấn đề:** user không cancel/retry; không biết đang làm gì.

**Yêu cầu:**

- Pipeline banner: bước, progress, ETA.
- Cancel.
- Retry bước lỗi.
- Xem log lỗi thân thiện.
- Thông báo khi xong.

**Acceptance:**

- [ ] Cancel ≤ 30s.
- [ ] Retry không nhân đôi response.
- [ ] Progress cập nhật ≤ 3s.

**Effort:** M · **Phase:** 4 · **Depends:** P0-02.

### F-07 — Onboarding & help

**Vấn đề:** khách mới không biết chọn level, đọc điểm.

**Yêu cầu:**

- Sample report/demo.
- Tooltip giải thích D1–D6, IAB, CI.
- Hướng dẫn chọn level/cost.
- FAQ/help center.
- Feedback widget.

**Acceptance:**

- [ ] Khách tự tạo audit đầu tiên không cần hỗ trợ.
- [ ] Help page có search.

**Effort:** M · **Phase:** 7.

---

## 3. Should-have trong 3–6 tháng

### F-08 — Stable question bank

- Bộ câu hỏi cố định theo brand + version.
- Audit mới dùng cùng bank.
- So sánh trend chính xác.
- Thêm câu mới → version mới.

**Acceptance:** 2 audit cùng bank so sánh được; report ghi version.

**Effort:** M · **Phase:** 7.

### F-09 — Benchmark ngành

- Điểm trung bình/percentile theo ngành/khu vực.
- Share of voice.
- Chỉ hiển thị khi sample đủ lớn.
- Ẩn danh.

**Acceptance:** benchmark có sample size + disclaimer.

**Effort:** L · **Phase:** 8.

### F-10 — Competitor tracking

- Quản lý competitor list.
- Alert competitor mới/tăng hạng.
- So sánh theo thời gian.
- Competitor profile.

**Acceptance:** alert đúng; không false positive.

**Effort:** M · **Phase:** 7.

### F-11 — Content brief & action tracking

- Từ weakness sinh brief theo trang.
- Gắn action item với URL.
- Đánh dấu done.
- Đo lại sau khi làm.

**Acceptance:** brief có evidence; re-measure so sánh.

**Effort:** L · **Phase:** 7.

### F-12 — QA & hallucination

- Sampling response.
- 2 reviewer/agreement.
- Hallucination/factual metric.
- Report disclosure.

**Acceptance:** QA agreement hiển thị; hallucination rate có sample.

**Effort:** L · **Phase:** 7.

### F-13 — Multi-language

- vi/en UI.
- Report theo locale.
- Timezone.
- Market language.

**Acceptance:** chuyển ngôn ngữ không reload; report đúng locale.

**Effort:** M · **Phase:** 7.

### F-14 — API & webhook

- API key scopes.
- REST `/api/v1`.
- Webhook events + signature + retry.
- OpenAPI/SDK.

**Acceptance:** tạo key; gọi API; webhook nhận event.

**Effort:** L · **Phase:** 7.

### F-15 — More AI engines

- Perplexity.
- Copilot/Bing.
- Google AI Overviews.
- Locale variants.

**Acceptance:** provider adapter; cost/quality test; flag rollout.

**Effort:** L · **Phase:** 8.

### F-16 — Crawler nâng cao

- Playwright cho CSR.
- PDF text extraction.
- llms.txt.
- Canonical/hreflang.
- CWV.
- Structured data validation.

**Acceptance:** CSR audit chính xác; check mới có test.

**Effort:** L · **Phase:** 7.

---

## 4. Later

- Marketplace/benchmark panel.
- AI agent tự fix content.
- Attribution AI citation → traffic → conversion.
- Looker Studio/Power BI.
- Mobile app.
- On-prem/private deployment.
- SSO/SCIM enterprise.
- Data residency.

---

## 5. Ưu tiên (RICE gợi ý)

| Feature | Reach | Impact | Confidence | Effort | Score |
|---|---:|---:|---:|---:|---:|
| F-01 Brand | 10 | 3 | 0.9 | 5 | 5.4 |
| F-02 Schedule | 10 | 3 | 0.9 | 5 | 5.4 |
| F-03 Report share | 10 | 3 | 0.9 | 5 | 5.4 |
| F-04 RBAC | 8 | 3 | 0.8 | 5 | 3.8 |
| F-05 Billing | 8 | 3 | 0.7 | 5 | 3.4 |
| F-06 Job UX | 10 | 2 | 0.9 | 2 | 9.0 |
| F-08 Question bank | 8 | 3 | 0.8 | 3 | 6.4 |
| F-09 Benchmark | 6 | 3 | 0.6 | 5 | 2.2 |
| F-12 QA | 6 | 2 | 0.7 | 4 | 2.1 |
| F-14 API | 5 | 2 | 0.7 | 4 | 1.8 |

> Score chỉ để thảo luận, không phải quyết định cuối.

---

## 6. Out of scope (hiện tại)

- Tự động sửa website khách.
- Đảm bảo thứ hạng AI (không thể).
- Đo traffic thực từ AI (cần log khách).
- Marketplace đối thủ toàn cầu.
- Mobile app native.
- On-prem.

---

## 7. Kết luận

Thứ tự build hợp lý:

1. **F-06 Job UX** (nhanh, giảm support).
2. **F-01 Brand** (nền cho mọi thứ).
3. **F-03 Report share** (giá trị bán hàng).
4. **F-02 Schedule** (giữ chân).
5. **F-04 RBAC + F-05 Billing** (scale đội/khách).
6. **F-08/F-10/F-12** (chất lượng measurement).
7. **F-13/F-14** (mở rộng thị trường/tích hợp).

Không build F-09/F-15 trước khi có đủ data/khách.
