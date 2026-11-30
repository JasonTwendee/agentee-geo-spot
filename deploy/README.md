# GEOSpot deployment (Docker Compose + Nginx)

> GCP + GitHub Actions + scheduled start/stop: xem `deploy/gcp/README.md`.

## Thành phần

- `app`: Node 24, build sẵn `dist/` + `server.js`, chạy `node server.js`.
- `nginx`: reverse proxy, basic auth, giới hạn request, TLS-ready.
- `geospot_data`: Docker volume chứa `data/audits.json` và `data/ai-cache.json`.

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

## 2. Basic auth

File `deploy/nginx/.htpasswd` đã được tạo cho user `admin` với mật khẩu ngẫu nhiên lưu tại `deploy/nginx/.initial-password` (quyền 600). Đổi ngay:

```bash
# Cách 1: dùng htpasswd (khuyến nghị, bcrypt)
docker run --rm httpd:2.4-alpine htpasswd -nbB admin 'mat-khau-moi' > deploy/nginx/.htpasswd

# Cách 2: dùng openssl (apr1)
printf 'admin:%s\n' "$(openssl passwd -apr1 'mat-khau-moi')" > deploy/nginx/.htpasswd
```

Sau đó xóa file mật khẩu tạm:

```bash
rm -f deploy/nginx/.initial-password
```

Không commit `.htpasswd` hoặc `.initial-password` (đã nằm trong `.gitignore`).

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
curl -u admin:mat-khau http://localhost/api/health
curl -u admin:mat-khau -I http://localhost/
```

Mở `http://IP_SERVER/` và đăng nhập bằng basic auth.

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

> Không chạy basic auth qua HTTP public. Chỉ mở port 80 để lấy cert, sau đó chuyển sang HTTPS.

## 7. Bảo mật & chi phí

- App **không có auth riêng**; toàn bộ bảo vệ nằm ở Nginx basic auth. Không publish port 3000 ra ngoài.
- App **không có rate limit riêng**; Nginx đang giới hạn 300 request/phút/IP, burst 100.
- Mỗi audit tốn nhiều lượt gọi AI. Giữ `question_count` và `repeat_count` thấp khi demo; theo dõi billing của nhà cung cấp.
- Không đưa `.env`, `data/`, `deploy/nginx/.htpasswd` vào image hoặc git.
- Nên đặt firewall chỉ mở 22/80/443.
- Cân nhắc backup định kỳ và giới hạn quyền truy cập SSH.

## 8. Kiểm tra sau deploy

```bash
curl -u admin:... https://geospot.example.com/api/health
docker compose ps
docker compose logs --tail=100 app
```

Kỳ vọng: `app` healthy, `nginx` running, `/api/health` trả `{"ok":true,...}`, UI tải được và audit mẫu Twendee hiển thị.
