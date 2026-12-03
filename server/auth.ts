import express, { type NextFunction, type Request, type Response } from 'express';
import cookieSession from 'cookie-session';
import * as oidc from 'openid-client';
import { orgStore, type OrgMember, type OrgRole } from './orgStore.ts';

export interface SessionUser {
  sub: string;
  email: string;
  name: string;
  org_id: string;
  org_role: OrgRole;
  is_super_admin: boolean;
}

interface PendingOidc {
  state: string;
  nonce: string;
  codeVerifier: string;
  returnTo: string;
}

interface AuthSession {
  user?: SessionUser;
  oidc?: PendingOidc;
  idToken?: string;
}

function authSession(req: Request): AuthSession {
  return ((req as Request & { session?: AuthSession }).session ??= {});
}

export function getSessionUser(req: Request): SessionUser | null {
  return authSession(req).user ?? null;
}

export function isSuperAdmin(req: Request): boolean {
  return getSessionUser(req)?.is_super_admin === true;
}

export function setSessionOrg(req: Request, orgId: string): void {
  const session = authSession(req);
  if (session.user) session.user.org_id = orgId;
}

function sessionSecret(): string {
  const configured = process.env.SESSION_SECRET?.trim();
  if (configured) return configured;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Thiếu SESSION_SECRET trong môi trường production.');
  }
  return 'dev-only-geospot-session-secret-change-me';
}

export function sessionMiddleware() {
  return cookieSession({
    name: 'geospot.sid',
    keys: [sessionSecret()],
    maxAge: 8 * 60 * 60 * 1000,
    httpOnly: true,
    sameSite: 'lax',
    secure:
      process.env.COOKIE_SECURE?.trim() === 'false'
        ? false
        : process.env.NODE_ENV === 'production',
    path: '/',
  });
}

let oidcConfigPromise: Promise<oidc.Configuration> | null = null;

async function oidcConfig(): Promise<oidc.Configuration> {
  if (oidcConfigPromise) return oidcConfigPromise;
  const issuer = process.env.OIDC_ISSUER?.trim();
  const clientId = process.env.OIDC_CLIENT_ID?.trim();
  const clientSecret = process.env.OIDC_CLIENT_SECRET?.trim();
  if (!issuer || !clientId || !clientSecret) {
    throw new Error('Chưa cấu hình OIDC_ISSUER / OIDC_CLIENT_ID / OIDC_CLIENT_SECRET.');
  }

  const internalBase = process.env.KEYCLOAK_INTERNAL_URL?.trim().replace(/\/+$/, '');
  let options: oidc.DiscoveryRequestOptions | undefined;
  if (internalBase) {
    const publicOrigin = new URL(issuer).origin;
    const internalOrigin = new URL(internalBase).origin;
    const rewriteFetch: oidc.CustomFetch = (url, fetchOptions) => {
      const target = url.startsWith(publicOrigin)
        ? `${internalOrigin}${url.slice(publicOrigin.length)}`
        : url;
      return globalThis.fetch(target, fetchOptions as unknown as RequestInit);
    };
    options = {
      [oidc.customFetch]: rewriteFetch,
      // The rewritten token/JWKS URLs use the private Docker network over HTTP.
      execute: [oidc.allowInsecureRequests],
    };
  }

  oidcConfigPromise = oidc.discovery(
    new URL(issuer),
    clientId,
    clientSecret,
    undefined,
    options
  ).catch((err) => {
    // Keycloak can still be starting after a VM boot. Do not cache a rejected
    // discovery promise; the next login request should retry.
    oidcConfigPromise = null;
    throw err;
  });
  return oidcConfigPromise;
}

function redirectUri(): string {
  const configured = process.env.OIDC_REDIRECT_URI?.trim();
  if (configured) return configured;
  const appUrl = process.env.APP_URL?.trim() || 'http://localhost:3000';
  return `${appUrl.replace(/\/+$/, '')}/auth/callback`;
}

function appBaseUrl(): string {
  const appUrl = process.env.APP_URL?.trim();
  if (appUrl) return `${appUrl.replace(/\/+$/, '')}/`;
  return `${new URL(redirectUri()).origin}/`;
}

function safeReturnTo(value: unknown): string {
  const raw = typeof value === 'string' ? value : '';
  // The public landing page owns `/`; authenticated users belong in `/app`.
  if (!raw.startsWith('/') || raw.startsWith('//')) return '/app';
  return raw;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function messagePage(title: string, message: string, refreshSeconds?: number): string {
  return `<!doctype html>
<html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
${refreshSeconds ? `<meta http-equiv="refresh" content="${refreshSeconds}">` : ''}
<title>${escapeHtml(title)} — GEOSpot</title>
<style>
body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f5f4ef;color:#17211f;font-family:ui-sans-serif,system-ui,sans-serif}
.card{max-width:520px;padding:32px;border:1px solid #d8d6cc;border-radius:18px;background:#fff;box-shadow:0 20px 60px rgba(23,33,31,.08)}
h1{font-size:20px;margin:0 0 12px}p{line-height:1.6;margin:0 0 20px}a{display:inline-block;padding:10px 16px;border-radius:999px;background:#0f3d38;color:#fff;text-decoration:none;font-weight:600}
</style></head><body><main class="card"><h1>${escapeHtml(title)}</h1><p>${escapeHtml(
    message
  )}</p><a href="/auth/login">Đăng nhập lại</a></main></body></html>`;
}

function nameFromClaims(claims: Record<string, unknown>, email: string): string {
  const given = typeof claims.given_name === 'string' ? claims.given_name : '';
  const family = typeof claims.family_name === 'string' ? claims.family_name : '';
  const full = [given, family].filter(Boolean).join(' ').trim();
  if (full) return full;
  if (typeof claims.name === 'string' && claims.name.trim()) return claims.name.trim();
  return email.split('@')[0];
}

function realmRoles(claims: Record<string, unknown>): string[] {
  const realmAccess = claims.realm_access;
  if (!realmAccess || typeof realmAccess !== 'object') return [];
  const roles = (realmAccess as { roles?: unknown }).roles;
  return Array.isArray(roles) ? roles.filter((role): role is string => typeof role === 'string') : [];
}

function jwtPayload(token: string | undefined): Record<string, unknown> {
  if (!token) return {};
  try {
    const part = token.split('.')[1];
    if (!part) return {};
    return JSON.parse(Buffer.from(part, 'base64url').toString('utf8')) as Record<string, unknown>;
  } catch {
    return {};
  }
}

function defaultOrgId(): string {
  const configured = process.env.DEFAULT_ORG_ID?.trim() || 'twendee';
  const org =
    orgStore.getOrganization(configured) ??
    orgStore.createOrganization({ name: process.env.DEFAULT_ORG_NAME?.trim() || configured, slug: configured });
  return org.id;
}

function resolveMember(input: {
  sub: string;
  email: string;
  name: string;
  isSuperAdmin: boolean;
}): OrgMember {
  let member =
    orgStore.findMemberBySub(input.sub) ?? orgStore.findMemberByEmail(input.email);
  if (!member && input.isSuperAdmin) {
    member = orgStore.ensureMemberForUser({
      sub: input.sub,
      email: input.email,
      name: input.name,
      defaultOrgId: defaultOrgId(),
      role: 'org_admin',
    });
  }
  if (!member) {
    throw new Error(
      'Tài khoản này chưa được cấp quyền vào tổ chức nào. Vui lòng liên hệ quản trị viên GEOSpot.'
    );
  }
  if (member.status !== 'active') {
    throw new Error('Tài khoản đã bị vô hiệu hóa. Vui lòng liên hệ quản trị viên.');
  }
  if (!member.keycloak_sub) {
    member = orgStore.updateMember(member.id, { keycloak_sub: input.sub, name: input.name });
  }
  return member;
}

function requireSession(req: Request, res: Response): SessionUser | null {
  const user = getSessionUser(req);
  if (!user) {
    res.status(401).json({ error: 'Chưa đăng nhập.' });
    return null;
  }
  return user;
}

export function createAuthRouter() {
  const router = express.Router();

  router.get('/login', async (req, res) => {
    try {
      const config = await oidcConfig();
      const state = oidc.randomState();
      const nonce = oidc.randomNonce();
      const codeVerifier = oidc.randomPKCECodeVerifier();
      const codeChallenge = await oidc.calculatePKCECodeChallenge(codeVerifier);
      authSession(req).oidc = {
        state,
        nonce,
        codeVerifier,
        returnTo: safeReturnTo(req.query.return_to),
      };
      const url = oidc.buildAuthorizationUrl(config, {
        redirect_uri: redirectUri(),
        scope: 'openid profile email',
        state,
        nonce,
        code_challenge: codeChallenge,
        code_challenge_method: 'S256',
        ui_locales: 'vi',
      });
      res.redirect(url.href);
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'Không khởi tạo được OIDC login.';
      // On VM boot the app can be ready before Keycloak. Auto-retry instead of
      // showing a technical "fetch failed" wall to the customer.
      const starting = /fetch failed|ECONNREFUSED|ENOTFOUND|timed out|timeout/i.test(raw);
      res
        .status(503)
        .send(
          messagePage(
            starting ? 'Hệ thống đang khởi động' : 'Chưa cấu hình đăng nhập',
            starting
              ? 'Trang đăng nhập đang khởi động cùng Keycloak. Trang sẽ tự thử lại sau 5 giây…'
              : raw,
            starting ? 5 : undefined
          )
        );
    }
  });

  router.get('/callback', async (req, res) => {
    const pending = authSession(req).oidc;
    try {
      if (!pending) throw new Error('Phiên đăng nhập đã hết hạn. Vui lòng thử lại.');
      const config = await oidcConfig();
      const currentUrl = new URL(req.originalUrl, new URL(redirectUri()).origin);
      const tokens = await oidc.authorizationCodeGrant(config, currentUrl, {
        pkceCodeVerifier: pending.codeVerifier,
        expectedState: pending.state,
        expectedNonce: pending.nonce,
      });
      const claims = tokens.claims() as Record<string, unknown> | undefined;
      if (!claims) throw new Error('Keycloak không trả về ID token.');
      const sub = typeof claims.sub === 'string' ? claims.sub : '';
      const email = String(claims.email || claims.preferred_username || '').trim().toLowerCase();
      if (!sub || !email) throw new Error('ID token thiếu sub hoặc email.');
      const roles = new Set([
        ...realmRoles(claims),
        ...realmRoles(jwtPayload(tokens.access_token)),
      ]);
      const isSuper = roles.has('super-admin');
      const name = nameFromClaims(claims, email);
      const member = resolveMember({ sub, email, name, isSuperAdmin: isSuper });
      const session = authSession(req);
      session.user = {
        sub,
        email,
        name,
        org_id: member.org_id,
        org_role: member.role,
        is_super_admin: isSuper,
      };
      session.idToken = tokens.id_token;
      delete session.oidc;
      res.redirect(safeReturnTo(pending.returnTo));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Đăng nhập thất bại.';
      res.status(403).send(messagePage('Không thể đăng nhập', message));
    }
  });

  router.post('/logout', (req, res) => {
    req.session = null;
    res.json({ ok: true });
  });

  router.get('/logout', async (req, res) => {
    const idToken = authSession(req).idToken;
    req.session = null;
    try {
      const config = await oidcConfig();
      const url = oidc.buildEndSessionUrl(config, {
        client_id: process.env.OIDC_CLIENT_ID?.trim() || '',
        post_logout_redirect_uri: appBaseUrl(),
        ...(idToken ? { id_token_hint: idToken } : {}),
      });
      res.redirect(url.href);
    } catch {
      res.redirect('/');
    }
  });

  return router;
}

export function requireApiAuth(req: Request, res: Response, next: NextFunction): void {
  if (!getSessionUser(req)) {
    res.status(401).json({ error: 'Chưa đăng nhập.' });
    return;
  }
  next();
}

export function requirePageAuth(req: Request, res: Response, next: NextFunction): void {
  if (getSessionUser(req)) {
    next();
    return;
  }
  const target =
    req.method === 'GET' && req.originalUrl.startsWith('/')
      ? `/auth/login?return_to=${encodeURIComponent(req.originalUrl)}`
      : '/auth/login';
  res.redirect(target);
}

export function mePayload(req: Request): {
  user: SessionUser;
  organization: { id: string; name: string; slug: string } | null;
} | null {
  const user = getSessionUser(req);
  if (!user) return null;
  const org = orgStore.getOrganization(user.org_id);
  return {
    user,
    organization: org ? { id: org.id, name: org.name, slug: org.slug } : null,
  };
}

export function requireSuperAdmin(req: Request, res: Response, next: NextFunction): void {
  const user = requireSession(req, res);
  if (!user) return;
  if (!user.is_super_admin) {
    res.status(403).json({ error: 'Chỉ super admin mới có quyền thực hiện thao tác này.' });
    return;
  }
  next();
}

export function requireOrgAdmin(req: Request, res: Response, next: NextFunction): void {
  const user = requireSession(req, res);
  if (!user) return;
  if (!user.is_super_admin && user.org_role !== 'org_admin') {
    res.status(403).json({ error: 'Bạn không có quyền quản lý người dùng.' });
    return;
  }
  next();
}
