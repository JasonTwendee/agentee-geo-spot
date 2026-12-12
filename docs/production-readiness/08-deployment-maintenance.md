# 08 — Deployment, Maintenance & DR

- **Mục tiêu:** vận hành 24/7, biết khi nào hỏng, khôi phục nhanh, không mất dữ liệu.
- **Liên quan:** P0-08, P0-09, P1-05; phase 0, 1, 5, 8, 9.
- **Hiện trạng:** 1 VM GCP, Docker Compose, Keycloak/Postgres cùng VM, VM bật theo lịch vận hành, backup thủ công.

---

## 1. Môi trường

| Môi trường | Mục đích | Dữ liệu | Truy cập |
|---|---|---|---|
| Local | Dev | Seed/fixture | Dev |
| Staging | Test tích hợp/e2e | Anonymized/seed | VPN/nội bộ |
| Production | Khách | Real | Public + admin allowlist |

**Quy tắc:**

- Cùng image cho staging/production; khác config.
- Không dùng key production ở staging.
- Staging có Keycloak realm riêng.
- Không test trên production.

---

## 2. Availability

### 2.1. Hiện tại

- VM schedule theo lịch vận hành.
- Một app instance; restart = downtime ngắn.
- Keycloak/Postgres cùng VM; RAM cạnh tranh.
- Health timer local; không external.

### 2.2. Target

| Giai đoạn | Availability | Cách làm |
|---|---|---|
| Pilot | 99.0% (24/7) | 1 VM, managed DB/Redis, backup |
| Production nhỏ | 99.5% | 2 API + LB, worker riêng |
| SaaS | 99.9% | Multi-AZ, managed services, canary |

### 2.3. 24/7

- Bỏ instance schedule; hoặc chỉ schedule staging.
- Nếu cần tiết kiệm: giữ VM 24/7 nhưng scale worker theo giờ.
- Audit không bị cắt lúc 19:00.
- Maintenance window: Chủ nhật 02:00–04:00, thông báo trước.

### 2.4. Zero-downtime deploy

```text
LB
 ├── API v1 (draining)
 └── API v2 (new)
```

- Rolling update: start new → health check → switch → drain old.
- Với Docker Compose 1 instance: chấp nhận downtime 10–30s, hoặc dùng 2 instance + Nginx upstream.
- Database migration expand/contract.
- SSE reconnect tự động.

---

## 3. Backup & DR

### 3.1. RPO/RTO

| Hạng mục | RPO | RTO |
|---|---|---|
| Postgres app | 15 phút (PITR) | 2 giờ |
| Postgres Keycloak | 24 giờ | 4 giờ |
| Object storage | 15 phút (versioning) | 1 giờ |
| Redis | Không cần (cache/session) | 15 phút (rebuild) |
| Secrets | 0 (Secret Manager) | 1 giờ |

### 3.2. Backup schedule

| Tần suất | Loại | Giữ |
|---|---|---|
| Continuous | Postgres WAL/PITR | 7–30 ngày |
| Daily | Snapshot DB + object storage | 30 ngày |
| Weekly | Full export JSON/CSV | 12 tuần |
| Monthly | Archive | 12 tháng |
| Quarterly | Restore drill | - |

### 3.3. Restore drill

1. Tạo DB mới từ snapshot.
2. Restore app + object storage.
3. Chạy migration.
4. Smoke test: login, list audit, mở report.
5. Đo RTO; ghi lại.
6. Xóa môi trường test.

**Không coi backup là có nếu chưa restore thử.**

### 3.4. Data retention

| Data | Retention | Ghi chú |
|---|---|---|
| Raw AI response | 12–24 tháng | Cấu hình theo plan |
| Crawl snapshot | 6–12 tháng | 5–10 trang |
| Audit/score | Theo hợp đồng | Soft delete 30 ngày |
| Report PDF | Theo hợp đồng | Version |
| Logs | 30–90 ngày | Không PII |
| Usage ledger | 24 tháng | Billing |
| Audit log | 24 tháng | Compliance |

---

## 4. Runbooks

Mỗi runbook gồm: triệu chứng, kiểm tra, hành động, escalation, thời gian mục tiêu.

### RB-01 — API 5xx cao

1. Xem dashboard error rate + log `request_id`.
2. Kiểm tra DB/Redis/queue.
3. Kiểm tra provider.
4. Rollback nếu do deploy.
5. Escalate nếu > 15 phút.

### RB-02 — Audit stuck

1. `GET /api/v1/audits/:id/summary` — status/progress.
2. Kiểm tra job `heartbeat_at`.
3. Cancel job; requeue.
4. Kiểm tra provider/circuit.
5. Thông báo khách nếu lâu.

### RB-03 — Queue backlog

1. Xem `job_queue_depth` theo type.
2. Scale worker.
3. Kiểm tra provider rate limit.
4. Tạm chặn tạo audit mới (429).
5. Alert.

### RB-04 — Provider outage/quota

1. Xác định provider.
2. Circuit open?
3. Chuyển fallback provider.
4. Thông báo admin.
5. Không retry vô hạn.

### RB-05 — Disk full

1. Kiểm tra `disk_used`.
2. Xóa log/tmp/cache cũ.
3. Chạy retention.
4. Mở rộng disk.
5. Kiểm tra data integrity.

### RB-06 — DB failover/restore

1. Xác nhận primary down.
2. Promote replica / restore snapshot.
3. Chạy migration.
4. Smoke test.
5. Cập nhật connection string.
6. Postmortem.

### RB-07 — Keycloak down/login loop

1. Kiểm tra Keycloak container/DB.
2. Kiểm tra issuer/internal URL.
3. Kiểm tra cookie size.
4. Restart Keycloak.
5. Fallback? Không; thông báo.

### RB-08 — Cert expiry

1. `certbot renew --dry-run`.
2. Copy cert; reload Nginx.
3. Alert trước 14 ngày.

### RB-09 — Data corruption

1. Stop writes.
2. Giữ file/DB corrupt.
3. Restore từ backup gần nhất.
4. Replay nếu có.
5. Postmortem.

### RB-10 — Security incident

1. Revoke key/session.
2. Rotate secret.
3. Block IP.
4. Preserve log.
5. Notify nếu cần.
6. Postmortem.

---

## 5. Patch & upgrade

| Hạng mục | Tần suất | Ghi chú |
|---|---|---|
| Dependency patch | Hàng tuần | Renovate auto-merge patch |
| Security critical | 48 giờ | Ưu tiên |
| Node LTS | 12–18 tháng | Test staging |
| Keycloak | Quý | Backup trước |
| Postgres major | 12–24 tháng | Maintenance window |
| Docker base | Hàng tháng | Rebuild + scan |
| TLS cert | Tự động | Alert 14 ngày |
| AI model | Hàng tháng | Kiểm tra deprecation |
| Backup restore | Quý | Drill |

---

## 6. Cost maintenance

### 6.1. Hiện tại

| Hạng mục | Chi phí/tháng |
|---|---:|
| VM standard 10h/ngày | $12–21 |
| Disk 50 GB | ~$5 |
| Static IP | ~$3.65 |
| Snapshot/egress | $2–5 |
| **Hạ tầng** | **~$23–35** |
| AI | $0.22–2.99/audit |
| OpenCode Go | $10 |
| DataForSEO | ~$0.002/local audit |

### 6.2. Target 24/7 + managed

| Hạng mục | Chi phí/tháng |
|---|---:|
| App VM 4 vCPU/8 GB | $50–100 |
| Managed Postgres | $30–80 |
| Managed Redis | $15–40 |
| Object storage | $5–20 |
| LB/CDN | $20–40 |
| Monitoring/Sentry | $20–50 |
| **Tổng** | **~$140–330** |

- AI cost tách riêng; theo dõi theo org.
- Pricing phải cover 3–5× cost AI + infra.
- Review cost hàng tháng; alert anomaly.

---

## 7. Team & on-call

### 7.1. Giai đoạn pilot

- 1 backend/DevOps primary.
- 1 frontend secondary.
- Founder escalation.
- Giờ hỗ trợ: giờ hành chính; best-effort ngoài giờ.

### 7.2. Giai đoạn SaaS

- On-call rotation 1 primary + 1 secondary.
- Escalation 15 phút.
- Runbook + access.
- Postmortem trong 48h cho P1.
- Error budget review hàng tháng.

### 7.3. Phân quyền vận hành

- Production access: least privilege, MFA, audit log.
- Không share root.
- Break-glass account.
- Offboarding ngay khi rời team.

---

## 8. Compliance & documentation

- Privacy policy, ToS, DPA.
- Data processing register.
- Retention/deletion policy.
- Security incident policy.
- Vendor list (AI providers, DataForSEO, GCP).
- Subprocessor list.
- Disaster recovery plan.
- Business continuity plan.

---

## 9. Acceptance criteria

- [ ] 24/7 hoặc SLA được ghi rõ.
- [ ] Backup tự động + restore drill pass.
- [ ] RPO/RTO đo được.
- [ ] 10 runbook có sẵn.
- [ ] External uptime + alert.
- [ ] Patch cadence + owner.
- [ ] Cost dashboard + alert.
- [ ] On-call rotation + escalation.
- [ ] Compliance docs.

---

## 10. Kết luận

Ops là phần **dễ bị bỏ qua nhất** nhưng quyết định niềm tin khách hàng. Ưu tiên:

1. 24/7 + backup automation (P0-08).
2. External monitoring + alert (P1-05).
3. Restore drill (P0-08).
4. Runbook + on-call (P1-05).
5. Cost/billing (P1-11).

Không hứa SLA 99.9% khi chưa có multi-instance + DR.
