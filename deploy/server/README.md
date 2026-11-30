# GEOSpot on xauusd-bot server

## Trạng thái đã deploy (2026-11-26)

- URL: **https://xauusd-bot.tailec308e.ts.net/geospot/**
- Basic auth: user `admin`; mật khẩu tạo/local ở `deploy/nginx/.initial-password`.
- Thư mục server: `/opt/geospot` (data bind mount `/opt/geospot/data`).
- Containers: `geospot-app` (healthy), `geospot-nginx` (0.0.0.0:8080, basic auth).
- Tailscale Funnel: 443 → xauusd-bot, **443 path `/geospot` → GEOSpot**.
- Truy cập nhanh trong tailnet: **http://<tailnet-ip>:8080/geospot/** (cùng basic auth).
- Key AI được cấu hình trong `.env`; không đưa key thật vào repo.
- Đã test end-to-end trên server: 5 câu × 2 platform, 10/10 response success, scoring + synthesis OK.
- `xauusd-bot` vẫn healthy; RAM GEOSpot ~44 MB (limit 1 GB), Nginx ~10 MB.

Mục tiêu: chạy **song song** với `xauusd-bot`, không đụng compose/container/port của bot.

## Truy cập nhanh

- Tailnet (máy có Tailscale): **http://<tailnet-ip>:8080** hoặc **http://<tailnet-ip>:8080/geospot/**
- Public HTTPS: **https://xauusd-bot.tailec308e.ts.net/geospot/**
- Public IP `<public-ip>:8080`: **chưa mở** — server nằm sau NAT, cần forward port trên router 192.168.1.1 nếu muốn dùng IP public.
- Cả hai URL đều dùng basic auth `admin` + mật khẩu trong `deploy/nginx/.initial-password`.

## Kiến trúc

```text
Internet / Tailnet
   │  HTTPS :443
   ▼
tailscaled (xauusd-bot, <tailnet-ip>)
   ├── /          -> http://127.0.0.1:3000  (xauusd-web)
   └── /geospot   -> http://127.0.0.1:8080  (GEOSpot)
                         │
                         ▼
                   geospot-nginx (basic auth)
                         │
                         ▼
                   geospot-app (Node 24, :3000)
                         │
                         └── /opt/geospot/data (140 GB partition)
```

- Dùng chung hostname/Funnel 443 của xauusd-bot, nhưng **khác path** `/geospot`.
- Không mở thêm port public; không đụng root `/` của xauusd-bot.
- App image nằm trên root disk (~316 MB); **toàn bộ dữ liệu runtime** nằm trên `/mnt/D`.
- Compose project riêng `geospot`; container `geospot-app`, `geospot-nginx`.
- Có `mem_limit` và log rotation để không ảnh hưởng bot.

## Tài nguyên server (khảo sát 2026-11-26)

| Mục | Hiện tại | GEOSpot dự kiến |
|---|---|---|
| CPU | i5-11400, 12 threads, load ~0.1 | thêm ~0-5% khi chạy audit |
| RAM | 15 GB, ~12 GB available | thêm ~200-400 MB (limit 1 GB) |
| Root disk | 88 GB, 12 GB free | +~350 MB (image + nginx) |
| `/mnt/D` | 140 GB, 129 GB free | project + data (vài MB → vài GB) |
| Port 8080 | free | Nginx 0.0.0.0:8080 (tailnet/LAN), basic auth |
| Port 443 | Tailscale Funnel xauusd-bot | dùng chung, path `/geospot` |
| Port 8443 | free | không dùng (đã gỡ route cũ nếu có) |

Kết luận: đủ chỗ, không cần chuyển Docker data-root. Nếu muốn thêm margin, chỉ cần `docker builder prune -f` (giải phóng ~9 GB build cache; không ảnh hưởng container đang chạy).

## Deploy

Từ máy local (thư mục GEOSpot):

```bash
./deploy/deploy-to-server.sh
```

Script sẽ:

1. Build `geospot-app:latest` từ source hiện tại.
2. `docker save | gzip | ssh | docker load` sang server (không build trên server).
3. Tạo `/opt/geospot/{data,nginx}`.
4. Copy compose + Nginx config + `.htpasswd` + `.env`.
5. `docker compose up -d` trong `/opt/geospot`.

Sau đó thêm path vào Funnel 443 (giữ nguyên root của xauusd-bot):

```bash
ssh <user>@<server-host> 'tailscale funnel --bg --https=443 --set-path /geospot http://127.0.0.1:8080'
ssh <user>@<server-host> 'tailscale funnel status'
```

URL: **https://xauusd-bot.tailec308e.ts.net/geospot/**

Basic auth: dùng user `admin` và mật khẩu trong `deploy/nginx/.initial-password` (local). Đổi mật khẩu trước khi public.

## Verify

```bash
ssh <user>@<server-host> 'cd /opt/geospot && docker compose ps'
ssh <user>@<server-host> 'curl -s -u admin:... http://127.0.0.1:8080/api/health'
curl -u admin:... https://xauusd-bot.tailec308e.ts.net/geospot/api/health
```

Kỳ vọng: hai container `healthy`, `/api/health` trả `{"ok":true,...}`.

## Vận hành

```bash
ssh <user>@<server-host>
cd /opt/geospot

docker compose ps
docker compose logs -f app
docker compose logs -f nginx
docker compose restart app
docker compose down            # giữ data trên /mnt/D
```

Không chạy `docker compose down -v` ở đây (không có volume; data là bind mount).

Update code: chạy lại `./deploy/deploy-to-server.sh` từ local (image mới + compose/config mới).

## Backup dữ liệu

```bash
ssh <user>@<server-host> \
  'tar czf /opt/geospot/backups/geospot-data-$(date +%F-%H%M).tgz -C /opt/geospot data'
```

Nên thêm cron/systemd timer nếu dùng production thật.

## Rollback / tắt GEOSpot

```bash
ssh <user>@<server-host> 'cd /opt/geospot && docker compose down'
ssh <user>@<server-host> 'tailscale funnel --https=443 --set-path /geospot off'
```

`xauusd-bot` không bị ảnh hưởng.

## Lưu ý bảo mật

- Funnel public + Nginx basic auth; luôn dùng HTTPS.
- `.env`, `.htpasswd` nằm trên server, quyền 600/644; không đưa vào image.
- Data `/opt/geospot/data` chứa audit + cache; backup và phân quyền phù hợp.
- Nếu mật khẩu basic auth bị lộ, đổi `deploy/nginx/.htpasswd` rồi restart Nginx.
