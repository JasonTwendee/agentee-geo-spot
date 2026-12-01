#!/bin/bash
# Deploy hook for `certbot renew`: refresh the copies Nginx serves and reload it.
# Runs ONLY when a certificate was actually renewed. See certbot-renew.service.
set -euo pipefail

DOMAIN="${GEOSPOT_DOMAIN:-geospot.agentee.digital}"
COMPOSE_DIR="${GEOSPOT_DIR:-/opt/geospot}"

cp "/etc/letsencrypt/live/${DOMAIN}/fullchain.pem" "${COMPOSE_DIR}/deploy/certs/"
cp "/etc/letsencrypt/live/${DOMAIN}/privkey.pem" "${COMPOSE_DIR}/deploy/certs/"
docker compose -f "${COMPOSE_DIR}/docker-compose.yml" exec -T nginx nginx -s reload
