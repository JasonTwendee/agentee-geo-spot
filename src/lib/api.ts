/**
 * Build-time base path, e.g. "/" for local dev and "/geospot/" when served
 * behind a shared reverse proxy at https://host/geospot/.
 */
const BASE_PATH = import.meta.env.BASE_URL.replace(/\/+$/, '');

export function apiUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${BASE_PATH}${normalized}`;
}

export function parseAuditIdFromPath(pathname: string, basePath = BASE_PATH): string | null {
  let path = pathname;
  if (basePath) {
    if (path === basePath) path = '/';
    else if (path.startsWith(`${basePath}/`)) path = path.slice(basePath.length);
  }
  const clean = path.replace(/^\/+|\/+$/g, '');
  const match = clean.match(/^audit-[A-Za-z0-9-]+$/);
  return match ? match[0] : null;
}

export function getAuditIdFromPath(): string | null {
  if (typeof window === 'undefined') return null;
  return parseAuditIdFromPath(window.location.pathname);
}

export function setAuditPath(id: string | null): void {
  if (typeof window === 'undefined') return;
  const prefix = BASE_PATH ? `${BASE_PATH}/` : '/';
  const next = id ? `${prefix}${id}` : prefix;
  window.history.replaceState(null, '', next);
}

export function parseBrandKeyFromPath(pathname: string, basePath = BASE_PATH): string | null {
  let path = pathname;
  if (basePath) {
    if (path === basePath) path = '/';
    else if (path.startsWith(`${basePath}/`)) path = path.slice(basePath.length);
  }
  const clean = path.replace(/^\/+|\/+$/g, '');
  const match = clean.match(/^brand-([A-Za-z0-9._-]+)$/);
  if (!match) return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}

export function getBrandKeyFromPath(): string | null {
  if (typeof window === 'undefined') return null;
  return parseBrandKeyFromPath(window.location.pathname);
}

export function setBrandPath(key: string | null): void {
  if (typeof window === 'undefined') return;
  const prefix = BASE_PATH ? `${BASE_PATH}/` : '/';
  const next = key ? `${prefix}brand-${encodeURIComponent(key)}` : prefix;
  window.history.replaceState(null, '', next);
}

