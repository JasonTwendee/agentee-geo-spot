# Keycloak Multi-Tenant Auth — Phase Plan

1. **Keycloak infrastructure** — deploy Keycloak 26.8.2 + Postgres on GCP VM, Tailscale Funnel 8443, systemd boot units, realm `geospot`, web/service-account clients, `super-admin` role.
2. **OIDC BFF** — `server/auth.ts`: login/callback/logout, PKCE, signed HttpOnly session, `/api/me`, page/API guards, internal backchannel rewrite.
3. **Tenancy** — `server/orgStore.ts`, `data/orgs.json`, audit `org_id`, route-level 404 scoping, per-org AI cache keys.
4. **Admin APIs + UI** — super admin org creation, org admin user creation/disable/reset, React admin modal and account menu.
5. **Rollout** — migrate legacy audits to `twendee`, deploy GHCR image, verify real accounts, remove Nginx basic auth, reboot test, docs/index update.
