# Keycloak Multi-Tenant Auth — Tracker

| Phase | Status | Evidence |
|---|---|---|
| 1. Keycloak infrastructure | done | Keycloak 26.8.2 + Postgres on GCP VM; Funnel 8443; `keycloak-compose.service`, `keycloak-tailscale-funnel.service`; reboot test |
| 2. OIDC BFF | done | Real login/logout for `hoands@abc.xyz.com` and `agent.twendee@abc.xyz.com`; `/api/me` roles; session cookie |
| 3. Tenancy | done | 17 audits migrated to `twendee`; Twendee member gets 404 for Acme audit; per-org AI cache keys |
| 4. Admin APIs + UI | done | Admin modal; create org/user; disable; reset password; Playwright smoke |
| 5. Rollout | done | GHCR image deployed; Nginx basic auth removed; docs updated; 63/63 tests |

Remaining follow-ups: automated HTTP route tests, data disk snapshot policy, optional Keycloak admin console IP restriction.
