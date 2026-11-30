#!/usr/bin/env bash
set -euo pipefail

cd /opt/geospot
if [[ -f /etc/geospot/geospot.env ]]; then
  set -a
  # shellcheck disable=SC1091
  source /etc/geospot/geospot.env
  set +a
fi

compose() { docker compose -f docker-compose.yml "$@"; }

app_id="$(compose ps -q app 2>/dev/null || true)"
if [[ -z "${app_id}" ]]; then
  echo "[healthcheck] app container missing; starting stack"
  compose up -d --remove-orphans
  exit 0
fi

app_status="$(docker inspect --format '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' "$app_id")"
case "${app_status}" in
  healthy|starting) ;;
  *)
    echo "[healthcheck] app is ${app_status}; restarting app + nginx"
    compose restart app nginx
    exit 0
    ;;
esac

nginx_id="$(compose ps -q nginx 2>/dev/null || true)"
if [[ -z "${nginx_id}" ]]; then
  echo "[healthcheck] nginx missing; starting stack"
  compose up -d --remove-orphans
  exit 0
fi

nginx_status="$(docker inspect --format '{{.State.Status}}' "$nginx_id")"
if [[ "${nginx_status}" != "running" ]]; then
  echo "[healthcheck] nginx is ${nginx_status}; restarting nginx"
  compose restart nginx
fi
