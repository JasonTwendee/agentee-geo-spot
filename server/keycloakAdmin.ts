import type { OrgRole } from './orgStore.ts';

interface KeycloakUser {
  id: string;
  username: string;
  email?: string;
  firstName?: string;
  lastName?: string;
  enabled?: boolean;
}

interface TokenResponse {
  access_token: string;
  expires_in: number;
}

let cachedToken: { value: string; expiresAt: number } | null = null;

function issuer(): string {
  const value = process.env.OIDC_ISSUER?.trim();
  if (!value) throw new Error('Thiếu OIDC_ISSUER.');
  return value.replace(/\/+$/, '');
}

function internalOrigin(): string {
  return (
    process.env.KEYCLOAK_INTERNAL_URL?.trim().replace(/\/+$/, '') ||
    new URL(issuer()).origin
  );
}

function adminBase(): string {
  return `${internalOrigin()}/admin/realms/${encodeURIComponent(realm())}`;
}

function realm(): string {
  const parts = issuer().split('/');
  return parts[parts.length - 1] || 'geospot';
}

async function adminToken(): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 15_000) {
    return cachedToken.value;
  }
  const clientId = process.env.KEYCLOAK_ADMIN_CLIENT_ID?.trim();
  const clientSecret = process.env.KEYCLOAK_ADMIN_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    throw new Error('Chưa cấu hình Keycloak Admin API.');
  }
  const body = new URLSearchParams({
    grant_type: 'client_credentials',
    client_id: clientId,
    client_secret: clientSecret,
  });
  const res = await fetch(
    `${internalOrigin()}/realms/${encodeURIComponent(realm())}/protocol/openid-connect/token`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    }
  );
  if (!res.ok) {
    throw new Error(`Không lấy được Keycloak admin token (HTTP ${res.status}).`);
  }
  const data = (await res.json()) as TokenResponse;
  cachedToken = {
    value: data.access_token,
    expiresAt: Date.now() + Math.max(30, data.expires_in ?? 60) * 1000,
  };
  return cachedToken.value;
}

async function adminRequest<T>(
  pathname: string,
  init: RequestInit = {}
): Promise<T | null> {
  const token = await adminToken();
  const res = await fetch(`${adminBase()}${pathname}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
  });
  if (res.status === 404) return null;
  if (!res.ok) {
    let detail = '';
    try {
      const body = (await res.json()) as { errorMessage?: string; error?: string };
      detail = body.errorMessage || body.error || '';
    } catch {
      // ignore
    }
    throw new Error(
      `Keycloak Admin API lỗi HTTP ${res.status}${detail ? `: ${detail}` : ''}.`
    );
  }
  if (res.status === 204) return null;
  const text = await res.text();
  if (!text) return null;
  return JSON.parse(text) as T;
}

export async function findKeycloakUserByEmail(email: string): Promise<KeycloakUser | null> {
  const users = await adminRequest<KeycloakUser[]>(
    `/users?email=${encodeURIComponent(email)}&exact=true&max=2`
  );
  return users?.find((user) => user.email?.toLowerCase() === email.toLowerCase()) ?? null;
}

export async function createKeycloakUser(input: {
  email: string;
  name: string;
  password: string;
  temporary?: boolean;
  orgId: string;
  orgRole: OrgRole;
}): Promise<KeycloakUser> {
  const existing = await findKeycloakUserByEmail(input.email);
  const [firstName, ...lastParts] = input.name.trim().split(/\s+/);
  const lastName = lastParts.join(' ') || firstName;
  let user = existing;
  if (!user) {
    const created = await adminRequest<{ id: string }>('/users', {
      method: 'POST',
      body: JSON.stringify({
        username: input.email,
        email: input.email,
        firstName: firstName || input.email,
        lastName,
        emailVerified: true,
        enabled: true,
        attributes: {
          org_id: [input.orgId],
          org_role: [input.orgRole],
        },
      }),
    });
    if (created?.id) {
      user = {
        id: created.id,
        username: input.email,
        email: input.email,
        firstName,
        lastName,
        enabled: true,
      };
    } else {
      // Keycloak returns 201 with an empty body and a Location header. The
      // user search can lag a few hundred milliseconds behind the write.
      for (let attempt = 0; attempt < 5 && !user; attempt += 1) {
        user = await findKeycloakUserByEmail(input.email);
        if (!user) await new Promise((resolve) => setTimeout(resolve, 250));
      }
    }
    if (!user) throw new Error(`Không tạo được user ${input.email} trên Keycloak.`);
  }

  await adminRequest(`/users/${encodeURIComponent(user.id)}/reset-password`, {
    method: 'PUT',
    body: JSON.stringify({
      type: 'password',
      value: input.password,
      temporary: input.temporary ?? true,
    }),
  });

  return user;
}

export async function setKeycloakUserEnabled(userId: string, enabled: boolean): Promise<void> {
  await adminRequest(`/users/${encodeURIComponent(userId)}`, {
    method: 'PUT',
    body: JSON.stringify({ enabled }),
  });
}

export async function resetKeycloakPassword(
  userId: string,
  password: string,
  temporary = true
): Promise<void> {
  await adminRequest(`/users/${encodeURIComponent(userId)}/reset-password`, {
    method: 'PUT',
    body: JSON.stringify({ type: 'password', value: password, temporary }),
  });
}
