#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

SERVER="${SERVER:-jason@xauusd-bot}"
REMOTE_DIR="${REMOTE_DIR:-/mnt/D/geospot}"
SSH_OPTS=(-o BatchMode=yes -o ConnectTimeout=15)

if [ ! -f .env ]; then
  echo "[deploy] .env is missing. Create it from .env.example and add at least one AI key." >&2
  exit 1
fi
if [ ! -f deploy/nginx/.htpasswd ]; then
  echo "[deploy] deploy/nginx/.htpasswd is missing. Run ./deploy/init.sh first." >&2
  exit 1
fi
if [ ! -f deploy/server/docker-compose.yml ]; then
  echo "[deploy] deploy/server/docker-compose.yml is missing." >&2
  exit 1
fi

echo "[deploy] target: $SERVER:$REMOTE_DIR"
echo "[deploy] checking SSH..."
ssh "${SSH_OPTS[@]}" "$SERVER" 'command -v docker >/dev/null && command -v rsync >/dev/null && echo "ssh/docker/rsync OK"'

echo "[deploy] building geospot-app:server with base /geospot/..."
docker build --build-arg VITE_BASE_PATH=/geospot/ -t geospot-app:server .

echo "[deploy] transferring image (compressed)..."
docker save geospot-app:server | gzip -1 | ssh "${SSH_OPTS[@]}" "$SERVER" 'gunzip | docker load'

echo "[deploy] transferring nginx image (avoids Docker Hub dependency)..."
docker pull -q nginx:stable-alpine >/dev/null
docker save nginx:stable-alpine | gzip -1 | ssh "${SSH_OPTS[@]}" "$SERVER" 'gunzip | docker load'

echo "[deploy] preparing $REMOTE_DIR..."
ssh "${SSH_OPTS[@]}" "$SERVER" "mkdir -p '$REMOTE_DIR/nginx' '$REMOTE_DIR/data' '$REMOTE_DIR/backups'"

echo "[deploy] copying compose/config/env..."
scp "${SSH_OPTS[@]}" deploy/server/docker-compose.yml "$SERVER:$REMOTE_DIR/docker-compose.yml"
scp "${SSH_OPTS[@]}" deploy/nginx/geospot.conf "$SERVER:$REMOTE_DIR/nginx/geospot.conf"
scp "${SSH_OPTS[@]}" deploy/nginx/.htpasswd "$SERVER:$REMOTE_DIR/nginx/.htpasswd"
scp "${SSH_OPTS[@]}" .env "$SERVER:$REMOTE_DIR/.env"

echo "[deploy] starting containers..."
ssh "${SSH_OPTS[@]}" "$SERVER" "chmod 600 '$REMOTE_DIR/.env' && chmod 644 '$REMOTE_DIR/nginx/.htpasswd' && cd '$REMOTE_DIR' && docker compose up -d && docker compose exec -T nginx nginx -t && docker compose restart nginx && docker compose ps"

cat <<EOF

[deploy] done.
[deploy] Public URL (subpath):
  https://xauusd-bot.tailec308e.ts.net/geospot/

[deploy] If the Tailscale path route is not present yet:
  ssh $SERVER 'tailscale funnel --bg --https=443 --set-path /geospot http://127.0.0.1:8080'
  ssh $SERVER 'tailscale funnel status'

[deploy] Basic auth password: deploy/nginx/.initial-password (local)
EOF
