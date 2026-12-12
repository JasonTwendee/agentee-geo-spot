# GCP deployment — GitHub build → GHCR → VM pull → Docker

## 1. Kiến trúc

```text
GitHub push main/tag
        │
        ▼
GitHub Actions
  ├─ npm run verify
  └─ docker buildx build
        │
        ▼
GHCR: ghcr.io/<owner>/<repo>:latest + :sha-xxxx
        │
        ▼ (VM boot 09:00, systemd)
GCP Compute Engine e2-medium
  systemd geospot-compose.service
    ├─ docker login ghcr.io (PAT read:packages)
    ├─ docker compose pull
    └─ docker compose up -d
  Docker: app + nginx
  Data: /opt/geospot-data (bind mount)
        │
        ▼
Public HTTPS / Keycloak OIDC
  Keycloak + Postgres: /opt/keycloak (same domain, /realms)
```

- GCP **không build**. Chỉ pull image và chạy Docker Compose.
- VM tự bật 09:00, tắt 19:00 theo giờ Việt Nam (có thể đổi timezone).
- Docker container tự restart; systemd timer kiểm tra health mỗi 2 phút.
- Dữ liệu audit/cache/org nằm trên data path `/opt/geospot-data`, không mất khi stop/start VM.

## 2. GitHub Actions

Workflow: `.github/workflows/build-image.yml`

- Chạy khi push `main`, tag `v*`, hoặc `workflow_dispatch`.
- Job `verify`: `npm ci && npm run verify` (lint + 107 test + build).
- Job `build`: build Docker image và push:
  - `ghcr.io/<owner>/<repo>:latest`
  - `ghcr.io/<owner>/<repo>:sha-<short>`
- `VITE_BASE_PATH` lấy từ GitHub Actions variable; mặc định `/`.
  - Nếu chạy dưới subpath `/geospot/`, đặt repository variable `VITE_BASE_PATH=/geospot/`.

### GHCR private

Mặc định package private. Trên VM cần GitHub PAT (classic) chỉ có `read:packages`, lưu trong `/etc/geospot/geospot.env`:

```env
GEOSPOT_IMAGE=ghcr.io/owner/repo:latest
GEOSPOT_DATA_PATH=/mnt/geospot-data
GHCR_USER=your-github-username
GHCR_TOKEN=github_pat_xxx
```

Có thể để package public để bỏ PAT, nhưng không khuyến nghị cho production.

## 3. Tạo hạ tầng GCP

### 3.1 Static IP + firewall

```bash
gcloud compute addresses create geospot-ip --region=asia-southeast1

gcloud compute firewall-rules create geospot-web \
  --allow tcp:80,tcp:443 \
  --source-ranges 0.0.0.0/0 \
  --target-tags geospot-web

gcloud compute firewall-rules create geospot-ssh-iap \
  --allow tcp:22 \
  --source-ranges 35.235.240.0/20 \
  --target-tags geospot-web
```

Không mở port 3000/8080 ra Internet.

### 3.2 VM + data disk

```bash
gcloud compute instances create geospot-prod \
  --zone=asia-southeast1-a \
  --machine-type=e2-medium \
  --image-family=ubuntu-2404-lts-amd64 \
  --image-project=ubuntu-os-cloud \
  --boot-disk-size=30GB \
  --boot-disk-type=pd-balanced \
  --address=geospot-ip \
  --tags=geospot-web \
  --metadata=enable-oslogin=TRUE
```

Tạo data disk 20 GB, attach, format `ext4`, mount `/mnt/geospot-data`, thêm `/etc/fstab`:

```bash
gcloud compute disks create geospot-data \
  --size=20GB --type=pd-balanced --zone=asia-southeast1-a

gcloud compute instances attach-disk geospot-prod \
  --disk=geospot-data --device-name=geospot-data \
  --zone=asia-southeast1-a
```

Trên VM:

```bash
ls -l /dev/disk/by-id/google-geospot-data
sudo mkfs.ext4 -m 0 -E lazy_itable_init=0,lazy_journal_init=0 \
  /dev/disk/by-id/google-geospot-data
sudo mkdir -p /mnt/geospot-data
sudo mount /dev/disk/by-id/google-geospot-data /mnt/geospot-data
echo 'UUID='$(sudo blkid -s UUID -o value /dev/disk/by-id/google-geospot-data)' /mnt/geospot-data ext4 defaults,nofail 0 2' | sudo tee -a /etc/fstab
```

> Data hiện tại chỉ ~11 MB; 20 GB đủ cho nhiều audit + snapshot. Không format disk nếu đã có dữ liệu.

### 3.3 Lịch bật/tắt 09:00–19:00

Dùng Compute Engine **instance schedule** (không cần Cloud Function):

```bash
gcloud compute resource-policies create instance-schedule geospot-hours \
  --region=asia-southeast1 \
  --vm-start-schedule="0 9 * * *" \
  --vm-stop-schedule="0 19 * * *" \
  --timezone="Asia/Ho_Chi_Minh"

gcloud compute instances add-resource-policies geospot-prod \
  --resource-policies=geospot-hours \
  --zone=asia-southeast1-a
```

- `Asia/Ho_Chi_Minh` = UTC+7. Nếu khách Malaysia, đổi `Asia/Kuala_Lumpur` (UTC+8).
- VM boot mất ~30–60 giây; nếu cần sẵn sàng đúng 09:00, đổi start thành `55 8 * * *`.
- **Lưu ý:** stop 19:00 sẽ ngắt audit đang chạy. App lưu response dần và tự resume khi VM bật lại, nhưng audit có thể mất lượt đang gọi. Nên tránh start High sau ~18:30 hoặc đổi stop thành 19:30.

### 3.4 TLS / domain

1. Trỏ DNS `geospot.example.com` → static IP.
2. Cài Certbot trên VM, dùng webroot `deploy/acme`.
3. Copy cert vào `deploy/certs/`, mở HTTPS block trong `deploy/nginx/geospot.conf`, reload Nginx.

Nginx hiện có rate limit; basic auth đã comment sau OIDC rollout. Giữ block cũ để rollback khẩn cấp.

### 3.5. Phương án Tailscale Funnel (không cần domain/TLS riêng)

```bash
sudo tailscale up --hostname=agentee-geo-spot --ssh
sudo tailscale funnel --bg 8080
sudo install -m 644 deploy/gcp/geospot-tailscale-funnel.service /etc/systemd/system/
sudo systemctl enable --now geospot-tailscale-funnel.service
```

URL dạng:

```text
https://agentee-geo-spot.tailec308e.ts.net/
```

Unit `geospot-tailscale-funnel.service` tự bật lại Funnel sau reboot. Nếu chỉ cần trong tailnet, dùng `tailscale serve --bg 8080` thay vì `funnel`.

### 3.6. Keycloak OIDC + multi-tenant

Keycloak 26.8.2 + Postgres chạy stack riêng tại `/opt/keycloak` và được public
qua chính domain app:

```text
https://geospot.agentee.digital/realms/geospot
```

- Realm `geospot`, web client `geospot-web`, service account client `geospot-admin`.
- Service account phải có client scope `kc-admin-api` (default) — Keycloak 26.8.2+ trả 401 nếu thiếu.
- Nginx route các path `/realms/`, `/resources/`, `/admin/`, `/js/`, `/login-actions/` về `http://keycloak:8080`.
- App dùng `OIDC_ISSUER=https://geospot.agentee.digital/realms/geospot`; `KEYCLOAK_INTERNAL_URL=http://keycloak:8080` cho token/JWKS/Admin API qua Docker network `geospot_default`.
- `COOKIE_SECURE=true` vì Nginx trực tiếp terminate TLS.
- Không cần Tailscale Funnel 8443; Keycloak admin console ở `https://geospot.agentee.digital/admin/`.
- Chi tiết cài đặt: `deploy/keycloak/README.md`.

### 3.7. Custom domain + Let's Encrypt

Ví dụ domain `geospot.agentee.digital` (A record trỏ về IP public của VM):

1. Mở GCP firewall `tcp:80` và `tcp:443`.
2. Trỏ DNS `A geospot.agentee.digital -> <VM_PUBLIC_IP>`.
3. Đổi `.env`:

```env
HTTP_PORT=80
HTTPS_PORT=443
APP_URL=https://geospot.agentee.digital
OIDC_REDIRECT_URI=https://geospot.agentee.digital/auth/callback
COOKIE_SECURE=true
```

4. Tắt toàn bộ Funnel cũ (app và Keycloak):

```bash
sudo systemctl disable --now geospot-tailscale-funnel.service
sudo tailscale funnel --https=443 off
sudo tailscale funnel --https=8443 off
```

5. Nginx dùng config `deploy/nginx/geospot.conf` với HTTP→HTTPS redirect và
   `ssl_certificate` tại `/etc/nginx/certs/fullchain.pem` +
   `/etc/nginx/certs/privkey.pem`.

6. Cấp cert:

```bash
sudo apt-get install -y certbot
sudo certbot certonly --webroot -w /opt/geospot/deploy/acme \
  -d geospot.agentee.digital --email superadmin@agentee.vn \
  --agree-tos --non-interactive
sudo cp /etc/letsencrypt/live/geospot.agentee.digital/fullchain.pem /opt/geospot/deploy/certs/
sudo cp /etc/letsencrypt/live/geospot.agentee.digital/privkey.pem /opt/geospot/deploy/certs/
```

7. Renewal hook `/etc/letsencrypt/renewal-hooks/deploy/geospot.sh` copy cert mới
   vào `deploy/certs/` và reload Nginx. `certbot.timer` tự chạy 2 lần/ngày.
8. Thêm `https://geospot.agentee.digital/auth/callback` vào Keycloak client
   `geospot-web`, cùng web origin và post-logout redirect.

Hiện app và Keycloak đều dùng chung domain `geospot.agentee.digital`; không còn
phụ thuộc Tailscale Funnel cho app/auth.

## 4. Cài đặt trên VM

```bash
gcloud compute ssh geospot-prod --zone=asia-southeast1-a --tunnel-through-iap

sudo apt update
sudo apt install -y git
sudo git clone https://github.com/OWNER/REPO.git /opt/geospot
cd /opt/geospot

# App secrets
cp .env.example .env
chmod 600 .env
# điền AI keys / DataForSEO
# điền OIDC_ISSUER, OIDC_CLIENT_ID/SECRET, OIDC_REDIRECT_URI,
# KEYCLOAK_ADMIN_CLIENT_ID/SECRET, KEYCLOAK_INTERNAL_URL, SESSION_SECRET,
# SUPER_ADMIN_EMAIL, TWENDEE_ADMIN_EMAIL, COOKIE_SECURE

# Nginx certs (basic auth is now optional/legacy)
# Tạo certs theo deploy/README.md nếu dùng TLS trực tiếp; basic auth đã tắt sau OIDC rollout.

# Mount data disk tại /mnt/geospot-data trước khi chạy bootstrap
sudo ./deploy/gcp/bootstrap-host.sh
```

Sau đó:

```bash
sudo nano /etc/geospot/geospot.env   # image + GHCR token
sudo systemctl start geospot-compose.service
sudo systemctl status geospot-compose.service
sudo systemctl status geospot-health.timer
```

Kiểm tra:

```bash
docker compose -f docker-compose.yml ps
curl -u admin:password https://geospot.example.com/api/health
```

## 5. Update / rollback

GitHub Actions push image mới. VM tự pull `latest` khi khởi động 09:00. Muốn deploy ngay:

```bash
sudo /opt/geospot/deploy/gcp/update.sh
# hoặc pin một SHA cụ thể:
sudo GEOSPOT_IMAGE=ghcr.io/owner/repo:sha-abc1234 /opt/geospot/deploy/gcp/update.sh
```

Rollback: chạy `update.sh` với tag SHA cũ, sau đó sửa `/etc/geospot/geospot.env` nếu muốn giữ.

## 6. Auto restart

- Docker Compose: `restart: unless-stopped` cho app + nginx.
- `geospot-compose.service`: chạy lại stack khi VM boot; `Restart=on-failure`.
- `geospot-health.timer`: mỗi 2 phút kiểm tra app health; nếu unhealthy → restart app + nginx.
- GCP standard VM có automatic restart khi host failure; maintenance mặc định live migrate.

Kiểm tra:

```bash
systemctl list-timers geospot-health.timer
journalctl -u geospot-health.service -n 50
docker compose -f docker-compose.yml logs -f app
```

## 7. Backup

- Snapshot schedule cho data disk daily, giữ 14 ngày.
- Export JSON weekly:
  ```bash
  gsutil cp /mnt/geospot-data/audits.json \
    gs://YOUR_BUCKET/geospot/audits-$(date +%F).json
  ```
- Test restore ít nhất 1 lần.

## 8. Chi phí ước tính

VM chỉ chạy **10 giờ/ngày** (300 giờ/tháng):

| Hạng mục | Ước tính |
|---|---:|
| e2-medium Singapore (300h) | $12–21 |
| 30 GB boot + 20 GB data | ~$5 |
| Static IP | ~$3.65 |
| Snapshot + egress nhỏ | ~$2–5 |
| **Tổng hạ tầng** | **~$23–35/tháng** |

Chưa gồm AI API (Low ~$0.22, Medium ~$0.80–1.05, High ~$2.24–2.99/audit).

Nếu cần 24/7, bỏ instance schedule: e2-medium ~$40–60/tháng.

## 9. Lưu ý bảo mật

- App yêu cầu OIDC session; API trả 401 khi chưa login. Audit được scope theo `org_id`; ID org khác trả 404.
- Keycloak admin console ở `https://geospot.agentee.digital/admin/`; dùng mật khẩu mạnh, bật brute-force protection (đã bật).
- Không tin `org_id` do client gửi; server lấy từ session.
- Session cookie ký bằng `SESSION_SECRET`; đổi secret sẽ logout toàn bộ user.


- Không commit `.env`, GHCR token, `.htpasswd`, certs.
- PAT chỉ `read:packages`; rotate định kỳ.
- SSH chỉ qua IAP; không mở 22 public.
- Basic auth chỉ là lớp đầu; nếu bán cho nhiều agency, cân nhắc Cloud IAP/SSO hoặc auth riêng.
- Giới hạn IP admin ở Nginx/firewall nếu có thể.
- API keys nên chuyển sang Secret Manager khi có nhiều người vận hành.

## 10. Giai đoạn tiếp theo (khi có GCP)

1. Tạo project, static IP, VM, disk, firewall.
2. Cấu hình DNS + TLS.
3. Clone repo, `.env`, GHCR token, mount disk.
4. Chạy bootstrap + systemd, test health.
5. Test một Low audit, sau đó Medium.
6. Bật instance schedule 09:00–19:00.
7. Kiểm tra stop/start: VM tự bật, Docker tự pull/up, health timer chạy.
8. Chạy backup/restore thử.
