import { extractHostname, isDomainMatch } from '../src/lib/scoring.ts';
import type { CitationItem } from '../src/types/audit';
import { safeFetchPublicUrl } from './urlSecurity.ts';

const TRACKING_PARAMS = new Set([
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'utm_id',
  'fbclid',
  'gclid',
  'mc_cid',
  'mc_eid',
]);

const PROBE_USER_AGENT =
  'Mozilla/5.0 (compatible; GEOSpot-LinkChecker/1.0; +https://geospot.local)';

export interface CitationProbeResult {
  finalUrl: string;
  httpStatus: number;
}

export type CitationProbeFn = (url: string) => Promise<CitationProbeResult>;

const citationProbeCache = new Map<string, { expiresAt: number; result: CitationProbeResult }>();
const PROBE_CACHE_TTL_MS = 30 * 60 * 1000;

export function isRedirectWrapperUrl(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl);
    const host = u.hostname.toLowerCase();
    if (host === 'vertexaisearch.cloud.google.com') return true;
    if ((host === 'www.google.com' || host === 'google.com') && u.pathname === '/url') return true;
    if (host.endsWith('bing.com') && u.pathname.startsWith('/ck/')) return true;
    return false;
  } catch {
    return false;
  }
}

export function cleanCitationUrl(rawUrl: string): string {
  try {
    const u = new URL(rawUrl);
    for (const key of Array.from(u.searchParams.keys())) {
      if (TRACKING_PARAMS.has(key.toLowerCase())) {
        u.searchParams.delete(key);
      }
    }
    return u.toString();
  } catch {
    return rawUrl.trim();
  }
}

export function isCitationHttpStatusAlive(httpStatus: number): boolean {
  if (httpStatus >= 200 && httpStatus < 400) return true;
  // 401/403/429 typically mean the destination exists but blocks automated bot probes (WAF/Cloudflare)
  if (httpStatus === 401 || httpStatus === 403 || httpStatus === 429) return true;
  return false;
}

export function extractMetaRefreshOrGoogleRedirect(html: string, baseUrl: string): string | null {
  if (!html) return null;
  const metaMatch = html.match(
    /<meta[^>]+http-equiv=["']?refresh["']?[^>]+content=["'][^"']*url=([^"'\s>]+)/i
  );
  if (metaMatch?.[1]) {
    try {
      return new URL(metaMatch[1].replace(/&amp;/g, '&'), baseUrl).toString();
    } catch {
      // ignore
    }
  }
  const jsMatch = html.match(/(?:window\.)?location(?:\.href)?\s*=\s*["'](https?:\/\/[^"']+)["']/i);
  if (jsMatch?.[1]) {
    return jsMatch[1];
  }
  return null;
}

export async function defaultProbeCitationUrl(rawUrl: string): Promise<CitationProbeResult> {
  const now = Date.now();
  const cached = citationProbeCache.get(rawUrl);
  if (cached && cached.expiresAt > now) {
    return cached.result;
  }

  let result: CitationProbeResult;
  try {
    const wrapper = isRedirectWrapperUrl(rawUrl);
    if (!wrapper) {
      const headAttempt = await safeFetchPublicUrl(rawUrl, {
        method: 'HEAD',
        headers: { 'User-Agent': PROBE_USER_AGENT, Accept: '*/*' },
        timeoutMs: 4000,
        maxRedirects: 4,
      });
      await headAttempt.response.body?.cancel().catch(() => {});

      const st = headAttempt.response.status;
      if (st !== 405 && st !== 501 && st !== 403 && st !== 400) {
        result = { finalUrl: cleanCitationUrl(headAttempt.finalUrl), httpStatus: st };
        cacheProbeResult(rawUrl, result);
        return result;
      }
    }

    // Fallback (or redirect wrapper): lightweight GET with small byte range
    const getAttempt = await safeFetchPublicUrl(rawUrl, {
      method: 'GET',
      headers: {
        'User-Agent': PROBE_USER_AGENT,
        Accept: 'text/html,application/xhtml+xml,*/*',
        Range: 'bytes=0-2048',
      },
      timeoutMs: 4500,
      maxRedirects: 5,
    });

    let finalUrl = getAttempt.finalUrl;
    let status = getAttempt.response.status;

    if (wrapper && status >= 200 && status < 300) {
      const snippet = (await getAttempt.response.text().catch(() => '')).slice(0, 4096);
      const target = extractMetaRefreshOrGoogleRedirect(snippet, finalUrl);
      if (target && !isRedirectWrapperUrl(target)) {
        const targetCheck = await safeFetchPublicUrl(target, {
          method: 'HEAD',
          headers: { 'User-Agent': PROBE_USER_AGENT },
          timeoutMs: 3500,
          maxRedirects: 3,
        }).catch(() => null);
        if (targetCheck) {
          await targetCheck.response.body?.cancel().catch(() => {});
          finalUrl = targetCheck.finalUrl;
          status = targetCheck.response.status;
        } else {
          finalUrl = target;
        }
      }
    } else {
      await getAttempt.response.body?.cancel().catch(() => {});
    }

    result = {
      finalUrl: cleanCitationUrl(finalUrl),
      httpStatus: status,
    };
  } catch {
    result = {
      finalUrl: cleanCitationUrl(rawUrl),
      httpStatus: 0,
    };
  }

  cacheProbeResult(rawUrl, result);
  return result;
}

function cacheProbeResult(key: string, result: CitationProbeResult) {
  if (citationProbeCache.size >= 2000) {
    const firstKey = citationProbeCache.keys().next().value;
    if (firstKey) citationProbeCache.delete(firstKey);
  }
  citationProbeCache.set(key, {
    expiresAt: Date.now() + PROBE_CACHE_TTL_MS,
    result,
  });
}

export async function resolveAndVerifyCitations(
  rawCitations: Array<{ url: string; title: string }>,
  websiteUrl: string,
  options: {
    probeFn?: CitationProbeFn;
    concurrency?: number;
    brandDomains?: string[];
  } = {}
): Promise<CitationItem[]> {
  if (rawCitations.length === 0) return [];
  const probeFn = options.probeFn ?? defaultProbeCitationUrl;
  const concurrency = Math.max(1, options.concurrency ?? 5);

  const uniqueInput: Array<{ url: string; title: string }> = [];
  const seenInput = new Set<string>();
  for (const c of rawCitations) {
    const trimmedUrl = (c.url ?? '').trim();
    if (!trimmedUrl || !/^https?:\/\//i.test(trimmedUrl)) continue;
    if (seenInput.has(trimmedUrl)) continue;
    seenInput.add(trimmedUrl);
    uniqueInput.push({ url: trimmedUrl, title: (c.title ?? '').trim() });
  }

  const resolvedItems: CitationItem[] = new Array(uniqueInput.length);
  let cursor = 0;

  async function worker() {
    while (cursor < uniqueInput.length) {
      const idx = cursor++;
      const item = uniqueInput[idx];
      const probe = await probeFn(item.url);
      const cleanFinalUrl = cleanCitationUrl(probe.finalUrl || item.url);
      const cleanOriginal = cleanCitationUrl(item.url);
      const domain = extractHostname(cleanFinalUrl);
      const isAlive = isCitationHttpStatusAlive(probe.httpStatus);
      const resolvedTitle =
        item.title && !isRedirectWrapperUrl(item.title) && item.title !== item.url
          ? item.title
          : domain || cleanFinalUrl;

      resolvedItems[idx] = {
        url: cleanFinalUrl,
        title: resolvedTitle,
        domain,
        is_brand_domain: isDomainMatch(cleanFinalUrl, websiteUrl, options.brandDomains),
        original_url: cleanFinalUrl !== cleanOriginal ? item.url : undefined,
        http_status: probe.httpStatus,
        is_alive: isAlive,
      };
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, uniqueInput.length) }, () => worker())
  );

  // Deduplicate after resolving redirects (keep alive over dead if both map to same final URL)
  const dedupedMap = new Map<string, CitationItem>();
  for (const item of resolvedItems) {
    if (!item) continue;
    const key = item.url.replace(/\/$/, '').toLowerCase();
    const existing = dedupedMap.get(key);
    if (!existing || (existing.is_alive === false && item.is_alive !== false)) {
      dedupedMap.set(key, item);
    }
  }

  // Sort alive citations first, dead citations last
  return Array.from(dedupedMap.values()).sort((a, b) => {
    const aAlive = a.is_alive === false ? 1 : 0;
    const bAlive = b.is_alive === false ? 1 : 0;
    return aAlive - bAlive;
  });
}
