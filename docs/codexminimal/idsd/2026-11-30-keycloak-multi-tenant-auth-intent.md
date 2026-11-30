# Keycloak Multi-Tenant Auth — Intent Contract

- **Date:** 2026-11-30
- **Stage:** implementation-ready
- **Classification:** idsd

## Intent

Replace Nginx basic auth with Keycloak OIDC and add simple multi-tenant
isolation so GEOSpot can serve multiple organizations.

- One user belongs to exactly one organization.
- Super admin creates organizations and their first org admin.
- Org admin creates/disables accounts inside their own organization.
- Any active member of an organization may create and view that organization's
  audits.
- Audit data, brand grouping, and AI cache must not leak across organizations.

## Non-goals (MVP)

- Keycloak Organizations feature.
- MFA, social/enterprise SSO, email invitations, SMTP.
- Fine-grained permissions per audit.
- Billing/quota UI.
- Moving audits or org membership from JSON to Postgres.
- User self-registration.

## Decisions

1. **Keycloak is self-hosted** on the GCP VM at
   `https://agentee-geo-spot.tailec308e.ts.net:8443`, realm `geospot`.
   Port 8443 avoids a path prefix and keeps the app Nginx config unchanged.
2. **BFF session** uses Keycloak authorization-code + PKCE. The browser never
   stores access tokens; Express keeps a signed HttpOnly cookie session.
3. **Org and member data live in `data/orgs.json`** for MVP. Keycloak remains
   the identity source. This avoids a second app database while the product is
   still single-instance.
4. **Audits carry `org_id`**. Legacy audits default to `twendee`. Every audit
   route checks the session's active org and returns 404 on cross-org IDs.
5. **AI cache keys include `org_id`**. Cache entries are tagged with `orgId`
   and recovery filters by the audit's org.
6. **Admin API uses the `geospot-admin` service account**. Keycloak 26.8.2+
   requires the built-in `kc-admin-api` client scope on custom service-account
   clients; otherwise Admin API calls return 401 even with valid roles.
7. **Basic auth stays until OIDC is verified**, then it is removed so customers
   see only the Keycloak login.

## Bounded specification

### Auth routes

- `GET /auth/login` → Keycloak authorization URL with state, nonce, PKCE.
- `GET /auth/callback` → validate, map user to org member, create session.
- `GET /auth/logout` → clear session, Keycloak end-session redirect.
- `GET /api/me` → current user + organization.
- `POST /api/me/org` → super admin switches active organization.

### Roles

- `super-admin` realm role in Keycloak → global access, org CRUD.
- `org_admin` in `orgs.json` → user management in own org.
- `org_member` in `orgs.json` → create/view audits in own org.

### Admin API

- `GET /api/admin/orgs` (super admin).
- `POST /api/admin/orgs` (super admin) → org + Keycloak org admin.
- `GET /api/admin/users?org_id=` (org admin, own org only).
- `POST /api/admin/users` (org admin) → Keycloak user + member record.
- `PATCH /api/admin/users/:id` → enable/disable, role (super admin only).
- `POST /api/admin/users/:id/reset-password` → temporary password.

### UI

- Header account menu with email, org, role, admin entry, logout.
- Admin modal: org switcher for super admin, member list, create org/admin,
  create member, disable/enable, reset password.
- Unauthenticated HTML redirects to `/auth/login`; expired API sessions redirect
  the SPA back through Keycloak.

## Test contract

- Unit: org creation/slug uniqueness, email normalization, cross-org rejection,
  Keycloak-sub binding, disabled-member rejection, tenancy helpers.
- E2E (local): Keycloak login for super admin/org admin/member; `/api/me` roles;
  admin APIs; IDOR returns 404; super admin org switch sees the other org.
- Regression: all existing 58 tests plus 5 new tests (63 total), lint, build.

## Evidence

- `npm run lint` — pass.
- `npm test` — 63/63 pass.
- `npm run build` — pass.
- Local Playwright against real Keycloak:
  - super admin sees `is_super_admin: true`;
  - Twendee member sees only `sample-twendee-2026`, Acme audit returns 404;
  - Acme admin sees only `audit-acme-idor-test`;
  - super admin switches org and sees the Acme audit.
- Admin modal screenshot: `/tmp/opencode/geospot-admin-modal.png`.

## Risks

- Basic auth is still enabled; remove only after production OIDC smoke test.
- `orgs.json` is single-instance; migrate to Postgres when horizontal scaling is
  needed.
- Keycloak adds ~400–500 MB RAM; VM has 2 GB swap and a 448 MB heap cap.
- Session logout revokes the local cookie; Keycloak SSO session is ended by the
  end-session redirect.

## Follow-up

1. Deploy image to GCP, append OIDC env to `/opt/geospot/.env`.
2. Verify both real accounts through the public URL.
3. Remove Nginx basic auth and re-test.
4. Update `docs/ai` indexes and `deploy/gcp/README.md`.
