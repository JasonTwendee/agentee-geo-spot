import type { LocalBusinessProfile } from '../src/types/audit';

const DATAFORSEO_BASE = 'https://api.dataforseo.com/v3';
const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const CACHE = new Map<string, { at: number; profile: LocalBusinessProfile | null }>();

const COUNTRY_MAP: Record<string, string> = {
  'việt nam': 'Vietnam',
  vietnam: 'Vietnam',
  malaysia: 'Malaysia',
  singapore: 'Singapore',
  'united states': 'United States',
  usa: 'United States',
  us: 'United States',
  'united kingdom': 'United Kingdom',
  uk: 'United Kingdom',
  australia: 'Australia',
  japan: 'Japan',
  korea: 'South Korea',
  'south korea': 'South Korea',
  thailand: 'Thailand',
  indonesia: 'Indonesia',
  philippines: 'Philippines',
  india: 'India',
  canada: 'Canada',
  germany: 'Germany',
  france: 'France',
};

function normalize(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

function basicAuth(): string | null {
  const login = process.env.DATAFORSEO_LOGIN;
  const password = process.env.DATAFORSEO_PASSWORD;
  if (!login || !password) return null;
  return Buffer.from(`${login}:${password}`).toString('base64');
}

function marketCountry(market: string | undefined, text = ''): string | null {
  const country = (market ?? '').split(/\s*[–—]\s*|\s+-\s+/)[0].trim();
  if (country && !/^(global|auto[- ]?detect|worldwide)$/i.test(country)) {
    return COUNTRY_MAP[country.toLowerCase()] ?? country;
  }

  const sample = text.toLowerCase();
  const countryKeys = Object.keys(COUNTRY_MAP).filter((key) => key.length > 2);
  for (const key of countryKeys.sort((a, b) => b.length - a.length)) {
    if (new RegExp(`\\b${key}\\b`, 'i').test(sample)) return COUNTRY_MAP[key];
  }

  const cityCountry: Record<string, string> = {
    skudai: 'Malaysia',
    'johor bahru': 'Malaysia',
    'kuala lumpur': 'Malaysia',
    penang: 'Malaysia',
    hanoi: 'Vietnam',
    'ho chi minh': 'Vietnam',
    'da nang': 'Vietnam',
    bangkok: 'Thailand',
    jakarta: 'Indonesia',
    manila: 'Philippines',
    'new york': 'United States',
    london: 'United Kingdom',
    sydney: 'Australia',
    tokyo: 'Japan',
    seoul: 'South Korea',
  };
  for (const [city, cityCountryName] of Object.entries(cityCountry)) {
    if (sample.includes(city)) return cityCountryName;
  }

  return null;
}

function marketLanguage(market: string | undefined, text = ''): string {
  if (/tiếng việt|vietnamese/i.test(market ?? '')) return 'vi';
  if (/[ăâđêôơưáàảãạấầẩẫậắằẳẵặéèẻẽẹếềểễệíìỉĩịóòỏõọốồổỗộớờởỡợúùủũụứừửữựýỳỷỹỵ]/i.test(text)) {
    return 'vi';
  }
  return 'en';
}

const CITY_NAMES = [
  'Skudai',
  'Johor Bahru',
  'Kuala Lumpur',
  'Penang',
  'Hanoi',
  'Ho Chi Minh',
  'Da Nang',
  'Bangkok',
  'Jakarta',
  'Manila',
  'Singapore',
  'Sydney',
  'Melbourne',
  'London',
  'New York',
  'Tokyo',
  'Seoul',
];

function extractCity(address: string | undefined): string | null {
  if (!address) return null;
  const lower = address.toLowerCase();
  for (const city of CITY_NAMES) {
    if (lower.includes(city.toLowerCase())) return city;
  }
  return null;
}

function hostOf(rawUrl: string | undefined): string {
  if (!rawUrl) return '';
  try {
    return new URL(rawUrl.includes('://') ? rawUrl : `https://${rawUrl}`).hostname
      .toLowerCase()
      .replace(/^www\./, '');
  } catch {
    return '';
  }
}

function pickBestItem(
  items: Array<Record<string, unknown>>,
  brandName: string,
  websiteUrl: string
): Record<string, unknown> | null {
  const brandKey = normalize(brandName);
  const websiteHost = hostOf(websiteUrl);

  let best: { item: Record<string, unknown>; score: number } | null = null;
  for (const item of items) {
    const title = typeof item.title === 'string' ? item.title : '';
    const titleKey = normalize(title);
    const itemUrl = typeof item.url === 'string' ? item.url : '';
    const itemHost = hostOf(itemUrl);
    let score = 0;

    if (titleKey && brandKey) {
      if (titleKey.includes(brandKey) || brandKey.includes(titleKey)) score += 6;
    }
    if (websiteHost && itemHost && itemHost === websiteHost) score += 12;
    if (item.rank_group === 1) score += 2;
    if (item.rating && typeof item.rating === 'object') score += 1;
    if (item.place_id) score += 1;

    if (!best || score > best.score) best = { item, score };
  }

  // Never pick a random competitor: require a name or website match.
  return best && best.score >= 6 ? best.item : null;
}

export function hasDataForSeoCredentials(): boolean {
  return (
    process.env.DATAFORSEO_ENABLED !== 'false' &&
    Boolean(process.env.DATAFORSEO_LOGIN && process.env.DATAFORSEO_PASSWORD)
  );
}

export async function fetchLocalBusinessProfile(params: {
  brandName: string;
  websiteUrl: string;
  market?: string;
  text?: string;
  address?: string;
}): Promise<LocalBusinessProfile | null> {
  if (!hasDataForSeoCredentials()) return null;

  const locationName = marketCountry(params.market, params.text);
  if (!locationName) return null;

  const city = extractCity(params.address);
  const keyword = city ? `${params.brandName} ${city}` : params.brandName;
  const cacheKey = `${hostOf(params.websiteUrl)}|${normalize(params.brandName)}|${locationName}|${city ?? ''}`;
  const debug = process.env.DATAFORSEO_DEBUG === 'true';
  if (debug) console.log('[dataforseo] query', { locationName, city, keyword });
  const cached = CACHE.get(cacheKey);
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) {
    return cached.profile;
  }

  const auth = basicAuth();
  if (!auth) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);
  try {
    const response = await fetch(`${DATAFORSEO_BASE}/serp/google/maps/live/advanced`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify([
        {
          keyword,
          location_name: locationName,
          language_code: marketLanguage(params.market, params.text),
          device: 'desktop',
          os: 'windows',
        },
      ]),
      signal: controller.signal,
    });
    if (!response.ok) {
      CACHE.set(cacheKey, { at: Date.now(), profile: null });
      return null;
    }

    const data = (await response.json()) as {
      cost?: number;
      tasks?: Array<{
        status_code?: number;
        cost?: number;
        result?: Array<{ items?: Array<Record<string, unknown>> }>;
      }>;
    };
    const task = data.tasks?.[0];
    if (!task || task.status_code !== 20000) {
      CACHE.set(cacheKey, { at: Date.now(), profile: null });
      return null;
    }

    const items = task.result?.[0]?.items ?? [];
    if (debug) {
      console.log('[dataforseo] response', {
        cost: data.cost,
        taskStatus: task.status_code,
        items: items.length,
        first: items[0]?.title,
      });
    }
    const item = pickBestItem(items, params.brandName, params.websiteUrl);
    if (!item) {
      CACHE.set(cacheKey, { at: Date.now(), profile: null });
      return null;
    }

    const rating =
      item.rating && typeof item.rating === 'object'
        ? (item.rating as { value?: unknown }).value
        : undefined;
    const votes =
      item.rating && typeof item.rating === 'object'
        ? (item.rating as { votes_count?: unknown }).votes_count
        : item.reviews_count;

    const profile: LocalBusinessProfile = {
      name: typeof item.title === 'string' ? item.title : params.brandName,
      rating: typeof rating === 'number' ? rating : undefined,
      reviews_count: typeof votes === 'number' ? votes : undefined,
      address: typeof item.address === 'string' ? item.address : undefined,
      category: typeof item.category === 'string' ? item.category : undefined,
      phone: typeof item.phone === 'string' ? item.phone : undefined,
      place_id: typeof item.place_id === 'string' ? item.place_id : undefined,
      url: typeof item.url === 'string' ? item.url : undefined,
      source: 'dataforseo_google_maps',
      fetched_at: new Date().toISOString(),
      cost_usd: typeof task.cost === 'number' ? task.cost : data.cost,
    };

    CACHE.set(cacheKey, { at: Date.now(), profile });
    return profile;
  } catch {
    CACHE.set(cacheKey, { at: Date.now(), profile: null });
    return null;
  } finally {
    clearTimeout(timer);
  }
}
