#!/usr/bin/env bash
# Create the GEOSpot realm, OIDC clients, roles and (optionally) first users.
# Run on the Docker host after the Keycloak stack is healthy.
#
# Required:
#   KEYCLOAK_ADMIN_PASSWORD
# Optional:
#   KEYCLOAK_CONTAINER      (default keycloak-keycloak-1)
#   GEOSPOT_PUBLIC_URL      (default https://agentee-geo-spot.tailec308e.ts.net)
#   KEYCLOAK_PUBLIC_URL     (default $GEOSPOT_PUBLIC_URL:8443)
#   SUPER_ADMIN_EMAIL / SUPER_ADMIN_PASSWORD
#   TWENDEE_ADMIN_EMAIL / TWENDEE_ADMIN_PASSWORD
#   OUT_ENV                 (default /opt/keycloak/app-oidc.env)
set -euo pipefail

: "${KEYCLOAK_ADMIN_PASSWORD:?set KEYCLOAK_ADMIN_PASSWORD}"
KEYCLOAK_CONTAINER="${KEYCLOAK_CONTAINER:-keycloak-keycloak-1}"
GEOSPOT_PUBLIC_URL="${GEOSPOT_PUBLIC_URL:-https://agentee-geo-spot.tailec308e.ts.net}"
KEYCLOAK_PUBLIC_URL="${KEYCLOAK_PUBLIC_URL:-${GEOSPOT_PUBLIC_URL}:8443}"
REALM="${REALM:-geospot}"
WEB_CLIENT_ID="${WEB_CLIENT_ID:-geospot-web}"
ADMIN_CLIENT_ID="${ADMIN_CLIENT_ID:-geospot-admin}"
OUT_ENV="${OUT_ENV:-/opt/keycloak/app-oidc.env}"

kcadm() {
  docker exec "$KEYCLOAK_CONTAINER" /opt/keycloak/bin/kcadm.sh "$@"
}

kcadm config credentials \
  --server http://localhost:8080 \
  --realm master \
  --user "${KEYCLOAK_ADMIN_USERNAME:-admin}" \
  --password "$KEYCLOAK_ADMIN_PASSWORD" >/dev/null

if ! kcadm get "realms/$REALM" >/dev/null 2>&1; then
  kcadm create realms -s "realm=$REALM" -s enabled=true -s "displayName=GEOSpot"
fi

kcadm update "realms/$REALM" \
  -s registrationAllowed=false \
  -s loginWithEmailAllowed=true \
  -s duplicateEmailsAllowed=false \
  -s resetPasswordAllowed=true \
  -s editUsernameAllowed=false \
  -s bruteForceProtected=true \
  -s sslRequired=external >/dev/null

# --- web client (BFF authorization-code flow) ---
if ! kcadm get clients -r "$REALM" -q "clientId=$WEB_CLIENT_ID" | grep -q '"id"'; then
  kcadm create clients -r "$REALM" \
    -s "clientId=$WEB_CLIENT_ID" \
    -s enabled=true \
    -s protocol=openid-connect \
    -s publicClient=false \
    -s standardFlowEnabled=true \
    -s implicitFlowEnabled=false \
    -s directAccessGrantsEnabled=false \
    -s serviceAccountsEnabled=false \
    -s "rootUrl=$GEOSPOT_PUBLIC_URL" \
    -s "baseUrl=$GEOSPOT_PUBLIC_URL" \
    -s "redirectUris=[\"$GEOSPOT_PUBLIC_URL/auth/callback\"]" \
    -s "webOrigins=[\"$GEOSPOT_PUBLIC_URL\"]" >/dev/null
fi

# --- service account client used by the app to manage org users ---
if ! kcadm get clients -r "$REALM" -q "clientId=$ADMIN_CLIENT_ID" | grep -q '"id"'; then
  kcadm create clients -r "$REALM" \
    -s "clientId=$ADMIN_CLIENT_ID" \
    -s enabled=true \
    -s protocol=openid-connect \
    -s publicClient=false \
    -s standardFlowEnabled=false \
    -s implicitFlowEnabled=false \
    -s directAccessGrantsEnabled=false \
    -s serviceAccountsEnabled=true >/dev/null
fi

ADMIN_CLIENT_UUID="$(kcadm get clients -r "$REALM" -q "clientId=$ADMIN_CLIENT_ID" --fields id --format csv --noquotes | tail -n1)"
SA_USER_ID="$(kcadm get "clients/$ADMIN_CLIENT_UUID/service-account-user" -r "$REALM" --fields id --format csv --noquotes | tail -n1)"
kcadm add-roles -r "$REALM" --uid "$SA_USER_ID" --cclientid realm-management \
  --rolename manage-users --rolename view-users --rolename query-users --rolename view-realm >/dev/null

# Keycloak 26.8.2+ requires the built-in kc-admin-api scope on custom
# service-account clients; without it every Admin API call returns 401.
ADMIN_API_SCOPE_ID="$(kcadm get client-scopes -r "$REALM" --fields id,name | python3 -c "
import json, sys
scopes = json.load(sys.stdin)
print(next((s['id'] for s in scopes if s.get('name') == 'kc-admin-api'), ''))
")"
if [[ -n "$ADMIN_API_SCOPE_ID" ]]; then
  if ! kcadm get "clients/$ADMIN_CLIENT_UUID/default-client-scopes" -r "$REALM" | grep -q "$ADMIN_API_SCOPE_ID"; then
    kcadm update "clients/$ADMIN_CLIENT_UUID/default-client-scopes/$ADMIN_API_SCOPE_ID" -r "$REALM" >/dev/null
  fi
fi

# --- realm role ---
if ! kcadm get "roles/super-admin" -r "$REALM" >/dev/null 2>&1; then
  kcadm create roles -r "$REALM" -s name=super-admin -s 'description=GEOSpot super admin' >/dev/null
fi

create_user() {
  local email="$1" password="$2" first="$3" last="$4"
  if kcadm get users -r "$REALM" -q "email=$email" | grep -q '"id"'; then
    echo "[keycloak] user exists: $email"
    return 0
  fi
  kcadm create users -r "$REALM" \
    -s "username=$email" \
    -s "email=$email" \
    -s emailVerified=true \
    -s enabled=true \
    -s "firstName=$first" \
    -s "lastName=$last" >/dev/null
  kcadm set-password -r "$REALM" --username "$email" --new-password "$password" >/dev/null
  echo "[keycloak] user created: $email"
}

if [[ -n "${SUPER_ADMIN_EMAIL:-}" && -n "${SUPER_ADMIN_PASSWORD:-}" ]]; then
  create_user "$SUPER_ADMIN_EMAIL" "$SUPER_ADMIN_PASSWORD" "Super" "Admin"
  kcadm add-roles -r "$REALM" --uusername "$SUPER_ADMIN_EMAIL" --rolename super-admin >/dev/null
fi

if [[ -n "${TWENDEE_ADMIN_EMAIL:-}" && -n "${TWENDEE_ADMIN_PASSWORD:-}" ]]; then
  create_user "$TWENDEE_ADMIN_EMAIL" "$TWENDEE_ADMIN_PASSWORD" "Twendee" "Admin"
fi

WEB_CLIENT_UUID="$(kcadm get clients -r "$REALM" -q "clientId=$WEB_CLIENT_ID" --fields id --format csv --noquotes | tail -n1)"
# Keep redirect/logout URIs in sync on re-runs.
kcadm update "clients/$WEB_CLIENT_UUID" -r "$REALM" \
  -s "redirectUris=[\"$GEOSPOT_PUBLIC_URL/auth/callback\"]" \
  -s "webOrigins=[\"$GEOSPOT_PUBLIC_URL\"]" \
  -s "attributes={\"post.logout.redirect.uris\":\"$GEOSPOT_PUBLIC_URL/\"}" >/dev/null
WEB_SECRET="$(kcadm get "clients/$WEB_CLIENT_UUID/client-secret" -r "$REALM" --fields value --format csv --noquotes | tail -n1)"
ADMIN_SECRET="$(kcadm get "clients/$ADMIN_CLIENT_UUID/client-secret" -r "$REALM" --fields value --format csv --noquotes | tail -n1)"

umask 077
cat >"$OUT_ENV" <<EOF
OIDC_ISSUER=$KEYCLOAK_PUBLIC_URL/realms/$REALM
OIDC_CLIENT_ID=$WEB_CLIENT_ID
OIDC_CLIENT_SECRET=$WEB_SECRET
OIDC_REDIRECT_URI=$GEOSPOT_PUBLIC_URL/auth/callback
KEYCLOAK_ADMIN_CLIENT_ID=$ADMIN_CLIENT_ID
KEYCLOAK_ADMIN_CLIENT_SECRET=$ADMIN_SECRET
SESSION_SECRET=$(openssl rand -hex 32)
EOF

echo "[keycloak] realm '$REALM' ready"
echo "[keycloak] app env written to $OUT_ENV (mode 600)"
