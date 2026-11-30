# Keycloak cho GEOSpot

Keycloak + Postgres chạy như một stack riêng trên VM GCP, expose qua Tailscale
Funnel port **8443**. App GEOSpot ở port 443, Keycloak ở port 8443 nên không
cần path prefix và không đụng Nginx của app.

## Chạy lần đầu

```bash
sudo mkdir -p /opt/keycloak
sudo cp deploy/keycloak/docker-compose.yml /opt/keycloak/
sudo cp deploy/keycloak/.env.example /opt/keycloak/.env
# sửa /opt/keycloak/.env, dùng mật khẩu mạnh
sudo chmod 600 /opt/keycloak/.env
cd /opt/keycloak && sudo docker compose up -d
```

Mở Funnel port 8443:

```bash
sudo tailscale funnel --bg --https=8443 http://127.0.0.1:8090
```

Tự khởi động cùng VM:

```bash
sudo install -m 644 deploy/keycloak/keycloak-compose.service /etc/systemd/system/
sudo install -m 644 deploy/keycloak/keycloak-tailscale-funnel.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now keycloak-compose.service keycloak-tailscale-funnel.service
```

Keycloak mất khoảng 60 giây sau reboot mới sẵn sàng; app GEOSpot vẫn lên
độc lập và chỉ lỗi login trong khoảng thời gian đó.

Kiểm tra:

```bash
curl -s https://agentee-geo-spot.tailec308e.ts.net:8443/realms/master/.well-known/openid-configuration | head
```

## Giao diện đăng nhập

Theme `geospot` nằm trong `deploy/keycloak/themes/geospot` và được mount vào
container tại `/opt/keycloak/themes/geospot`. Bật theme cho realm:

```bash
kcadm.sh update realms/geospot -s loginTheme=geospot \
  -s internationalizationEnabled=true \
  -s 'supportedLocales=["vi","en"]' -s defaultLocale=vi
```

Sau khi sửa `login.ftl`/CSS, phải **recreate** container Keycloak (không chỉ
restart) để xóa theme resource cache:

```bash
docker compose up -d --force-recreate keycloak
```

## Tạo realm/client

Chạy `kcadm.sh` trong container:

```bash
sudo docker exec -it keycloak-keycloak-1 /opt/keycloak/bin/kcadm.sh \
  config credentials --server http://localhost:8080 --realm master \
  --user admin --password '<KEYCLOAK_ADMIN_PASSWORD>'
```

Các bước tạo realm, client, role và user nằm trong `deploy/keycloak/setup-realm.sh`.
Script đọc biến môi trường, không hard-code secret.

> **Keycloak 26.8.2+:** client service account phải được gán client scope
> `kc-admin-api` (default scope), nếu không Admin API trả `401 Unauthorized`
> dù service account đã có role `manage-users`. Script đã tự gán scope này.

## Biến môi trường app

Sau khi tạo client, thêm vào `/opt/geospot/.env`:

```text
OIDC_ISSUER=https://agentee-geo-spot.tailec308e.ts.net:8443/realms/geospot
OIDC_CLIENT_ID=geospot-web
OIDC_CLIENT_SECRET=<client secret>
OIDC_REDIRECT_URI=https://agentee-geo-spot.tailec308e.ts.net/auth/callback
# Optional: app container reaches Keycloak through the shared Docker network.
KEYCLOAK_INTERNAL_URL=http://keycloak:8080
KEYCLOAK_ADMIN_CLIENT_ID=geospot-admin
KEYCLOAK_ADMIN_CLIENT_SECRET=<service account client secret>
SESSION_SECRET=<random 32+ bytes>
```

## Lưu ý

- Keycloak dùng JVM nên cần RAM; VM 2 GB đã bật swap và cap heap 448 MB.
- Không mở port 8090 ra ngoài; chỉ Tailscale Funnel 8443 được public.
- Backup volume `keycloak_db` cùng với `/opt/geospot-data`.
- Đổi mật khẩu admin Keycloak ngay sau lần login đầu.
