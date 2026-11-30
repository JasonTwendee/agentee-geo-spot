#!/usr/bin/env bash
set -euo pipefail

# Pull the image configured in /etc/geospot/geospot.env and restart the stack.
# Usage:
#   sudo /opt/geospot/deploy/gcp/update.sh
#   sudo GEOSPOT_IMAGE=ghcr.io/owner/repo:sha-abc1234 /opt/geospot/deploy/gcp/update.sh

cd /opt/geospot
override_image="${GEOSPOT_IMAGE:-}"
if [[ -f /etc/geospot/geospot.env ]]; then
  set -a
  # shellcheck disable=SC1091
  source /etc/geospot/geospot.env
  set +a
fi
if [[ -n "${override_image}" ]]; then
  export GEOSPOT_IMAGE="${override_image}"
fi

if [[ -n "${GHCR_TOKEN:-}" ]]; then
  printf '%s' "${GHCR_TOKEN}" | docker login ghcr.io -u "${GHCR_USER:-github}" --password-stdin
fi

compose() { docker compose -f docker-compose.yml "$@"; }

echo "[update] pulling ${GEOSPOT_IMAGE:-local image}..."
compose pull
echo "[update] starting stack..."
compose up -d --remove-orphans

app_id="$(compose ps -q app 2>/dev/null || true)"
if [[ -z "${app_id}" ]]; then
  echo "[update] app container did not start" >&2
  compose logs --tail=120 app >&2 || true
  exit 1
fi

for _ in $(seq 1 45); do
  status="$(docker inspect --format '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' "$app_id" 2>/dev/null || true)"
  if [[ "${status}" == "healthy" ]]; then
    echo "[update] app healthy"
    docker image prune -f >/dev/null 2>&1 || true
    exit 0
  fi
  sleep 2
done

echo "[update] app did not become healthy" >&2
compose logs --tail=160 app >&2 || true
exit 1
