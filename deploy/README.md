# GEOSpot deployment (Docker Compose + Nginx)

> GCP + GitHub Actions + scheduled start/stop: xem `deploy/gcp/README.md`.

## Thành phần

- `app`: Node 24, build sẵn `dist/` + `server.js`, chạy `node server.js`.
- `nginx`: reverse proxy, rate limit, TLS-ready; basic auth là legacy/rollback.
- `geospot_data`: Docker volume chứa `data/audits.json`, `data/ai-cache.json`, `data/orgs.json`.

## 1. Chuẩn bị `.env`

Cách nhanh (tạo `.env` + basic auth ngẫu nhiên nếu chưa có):

```bash
./deploy/init.sh
```

Hoặc làm thủ công:

```bash
cp .env.example .env
chmod 600 .env
```

Điền ít nhất một AI key. Khuyến nghị `GEMINI_API_KEY` vì các bước sinh câu hỏi / phân loại / tổng hợp mặc định dùng Gemini; nếu thiếu, app tự fallback sang OpenAI → DeepSeek → Claude.

> **Quan trọng:** các key từng nằm trong file plaintext `geo_key.txt`. Hãy rotate (tạo key mới, thu hồi key cũ) trước khi đưa lên server public.

## 2. Authentication (Keycloak OIDC)

Production dùng Keycloak OIDC. Cấu hình trong `.env`:

```env
OIDC_ISSUER=https://auth.example.com/realms/geospot
OIDC_CLIENT_ID=geospot-web
OIDC_CLIENT_SECRET=...
OIDC_REDIRECT_URI=https://geospot.example.com/auth/callback
KEYCLOAK_ADMIN_CLIENT_ID=geospot-admin
KEYCLOAK_ADMIN_CLIENT_SECRET=...
SESSION_SECRET=<random 32+ bytes>
APP_URL=https://geospot.example.com
SUPER_ADMIN_EMAIL=...
TWENDEE_ADMIN_EMAIL=...
COOKIE_SECURE=true
```

- Keycloak self-host: xem `deploy/keycloak/README.md`.
- `COOKIE_SECURE=true` khi Nginx terminate TLS; đặt `false` khi TLS terminate ở upstream (Tailscale Funnel) và Nginx nhận HTTP.
- Nếu app container không truy cập được issuer public, đặt `KEYCLOAK_INTERNAL_URL=http://keycloak:8080` để rewrite token/JWKS/Admin API qua Docker network.
- Nginx basic auth đã được comment trong `deploy/nginx/geospot.conf`. Giữ block htpasswd cũ để rollback khẩn cấp; bật lại bằng cách bỏ comment `auth_basic` và reload Nginx.

## 3. Chạy

```bash
docker compose up -d --build
docker compose ps
docker compose logs -f app
```

Nếu deploy dưới subpath (ví dụ `/geospot/`), build với:

```bash
docker build --build-arg VITE_BASE_PATH=/geospot/ -t geospot-app:latest .
```

Nginx config đã có sẵn location `/geospot/`; với GCP dùng root domain/Tailscale Serve hoặc đổi `VITE_BASE_PATH` tương ứng.

Kiểm tra:

```bash
curl -s http://localhost/api/health
curl -sI https://geospot.example.com/
```

Mở `https://geospot.example.com/`; app redirect sang Keycloak để đăng nhập.

Nếu port 80/443 đã bị chiếm trên host, đặt lại port trong `.env`:

```env
HTTP_PORT=8080
HTTPS_PORT=8443
```

rồi chạy `docker compose up -d` và truy cập `http://IP_SERVER:8080/`. Trên server thật nên dùng mặc định 80/443 (hoặc map sau một reverse proxy khác).

## 4. Dữ liệu & backup

- Dữ liệu nằm trong volume `geospot_data`, không nằm trong image.
- Backup:

```bash
mkdir -p backups
docker run --rm \
  -v geospot_data:/data:ro \
  -v "$PWD/backups":/backup \
  alpine tar czf /backup/geospot-data-$(date +%F-%H%M).tgz -C /data .
```

- Restore: dừng app, giải nén vào volume, start lại.

## 5. Cập nhật phiên bản

```bash
# copy code mới lên server
docker compose up -d --build
docker image prune -f
```

Volume `geospot_data` được giữ nguyên.

## 6. TLS với Let's Encrypt

1. Trỏ DNS domain về IP server.
2. Lấy cert bằng webroot (Nginx đã mở `/.well-known/acme-challenge/`):

```bash
sudo certbot certonly --webroot -w ./deploy/acme -d geospot.example.com
sudo cp /etc/letsencrypt/live/geospot.example.com/fullchain.pem deploy/certs/
sudo cp /etc/letsencrypt/live/geospot.example.com/privkey.pem deploy/certs/
```

3. Mở block HTTPS trong `deploy/nginx/geospot.conf`, thay `geospot.example.com`, rồi:

```bash
docker compose exec nginx nginx -t
docker compose exec nginx nginx -s reload
```

4. Redirect HTTP → HTTPS: bật server block redirect cuối file.
5. Gia hạn: thêm cron/systemd timer chạy `certbot renew` và reload Nginx.

> Không chạy app qua HTTP public. Chỉ mở port 80 để lấy cert, sau đó chuyển sang HTTPS.

## 7. Bảo mật & chi phí

- App yêu cầu Keycloak OIDC session; API trả 401 khi chưa login. Audit scope theo `org_id`; ID org khác trả 404. Không publish port 3000 ra ngoài.
- App **không có rate limit riêng**; Nginx đang giới hạn 300 request/phút/IP, burst 100.
- Mỗi audit tốn nhiều lượt gọi AI. Giữ `question_count` và `repeat_count` thấp khi demo; theo dõi billing của nhà cung cấp.
- Không đưa `.env`, `data/`, `deploy/nginx/.htpasswd`, `deploy/keycloak/.env` vào image hoặc git.
- Nên đặt firewall chỉ mở 22/80/443.
- Cân nhắc backup định kỳ và giới hạn quyền truy cập SSH.

## 8. Kiểm tra sau deploy

```bash
curl -u admin:... https://geospot.example.com/api/health
docker compose ps
docker compose logs --tail=100 app
```

Kỳ vọng: `app` healthy, `nginx` running, `/api/health` trả `{"ok":true,...}`, UI tải được và audit mẫu Twendee hiển thị.
