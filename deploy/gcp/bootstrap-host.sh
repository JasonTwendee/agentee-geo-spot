#!/usr/bin/env bash
set -euo pipefail

# Run on a fresh Ubuntu 24.04 VM after the repo is cloned at /opt/geospot.
# The persistent data disk must already be mounted at /mnt/geospot-data.
# This script does NOT partition/format disks.

if [[ "${EUID}" -ne 0 ]]; then
  echo "Run as root: sudo $0" >&2
  exit 1
fi

cd /opt/geospot

if [[ ! -d /opt/geospot/.git && ! -f /opt/geospot/docker-compose.yml ]]; then
  echo "Repo not found at /opt/geospot" >&2
  exit 1
fi

if ! mountpoint -q /mnt/geospot-data; then
  echo "Persistent data disk is not mounted at /mnt/geospot-data." >&2
  echo "Format/attach/mount it first so audits are not written to the boot disk." >&2
  exit 1
fi

apt-get update
apt-get install -y docker.io docker-compose-v2 ca-certificates curl git
systemctl enable --now docker

install -d -m 755 /etc/geospot
if [[ ! -f /etc/geospot/geospot.env ]]; then
  install -m 600 deploy/gcp/geospot.env.example /etc/geospot/geospot.env
  echo "Created /etc/geospot/geospot.env — edit GEOSPOT_IMAGE/GHCR_TOKEN before starting."
fi

install -m 644 deploy/gcp/geospot-compose.service /etc/systemd/system/geospot-compose.service
install -m 644 deploy/gcp/geospot-health.service /etc/systemd/system/geospot-health.service
install -m 644 deploy/gcp/geospot-health.timer /etc/systemd/system/geospot-health.timer
if command -v tailscale >/dev/null 2>&1; then
  install -m 644 deploy/gcp/geospot-tailscale-funnel.service /etc/systemd/system/geospot-tailscale-funnel.service
fi
chmod +x deploy/gcp/healthcheck.sh deploy/gcp/update.sh

systemctl daemon-reload
if command -v tailscale >/dev/null 2>&1; then
  systemctl enable geospot-compose.service geospot-health.timer geospot-tailscale-funnel.service
else
  systemctl enable geospot-compose.service geospot-health.timer
  echo "Tailscale chưa cài; cài rồi chạy: systemctl enable --now geospot-tailscale-funnel.service"
fi
echo "Bootstrap done. Edit /etc/geospot/geospot.env and .env, then:"
echo "  sudo systemctl start geospot-compose.service"
