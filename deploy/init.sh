#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

mkdir -p deploy/nginx deploy/certs deploy/acme
touch deploy/certs/.gitkeep deploy/acme/.gitkeep

if [ ! -f .env ]; then
  cp .env.example .env
  chmod 600 .env
  echo "[init] Created .env from .env.example. Fill in at least one AI API key."
else
  echo "[init] .env already exists; leaving it untouched."
fi

if [ ! -f deploy/nginx/.htpasswd ]; then
  if ! command -v openssl >/dev/null 2>&1; then
    echo "[init] openssl is required to generate the basic-auth password." >&2
    exit 1
  fi
  PASS="$(openssl rand -hex 12)"
  HASH="$(openssl passwd -apr1 "$PASS")"
  printf 'admin:%s\n' "$HASH" > deploy/nginx/.htpasswd
  chmod 644 deploy/nginx/.htpasswd
  printf 'username: admin\npassword: %s\n' "$PASS" > deploy/nginx/.initial-password
  chmod 600 deploy/nginx/.initial-password
  echo "[init] Basic auth user: admin"
  echo "[init] Initial password: deploy/nginx/.initial-password (600). Change it before public use."
else
  echo "[init] deploy/nginx/.htpasswd already exists; leaving it untouched."
fi

echo
echo "Next steps:"
echo "  1. Edit .env and add AI provider keys."
echo "  2. docker compose up -d --build"
echo "  3. Open http://SERVER/ and log in with the basic-auth credentials."
