import type {
  AiCostEvent,
  AiPricingConfig,
  CostLineItem,
  CostProvider,
  CostSource,
  ModelPrice,
  OrgCostOverview,
  OrgCostRun,
} from '../types/cost';

export interface UsageForCost {
  input_tokens: number;
  output_tokens: number;
  cache_read_tokens?: number;
  cache_write_tokens?: number;
  web_search_count?: number;
  provider_cost_usd?: number;
}

export interface CalculatedCost {
  line_items: CostLineItem[];
  total_cost_usd: number;
  cost_source: CostSource;
  pricing_version: string;
}

function roundMoney(value: number): number {
  return Math.round(value * 1_000_000) / 1_000_000;
}

function roundQuantity(value: number): number {
  return Math.round(value * 1000) / 1000;
}

export function resolveModelPrice(
  provider: CostProvider,
  model: string,
  pricing: AiPricingConfig
): ModelPrice | null {
  const normalizedModel = model.trim().toLowerCase();
  const candidates = pricing.models
    .filter((entry) => entry.provider === provider)
    .filter((entry) => {
      const pattern = entry.model_pattern.trim().toLowerCase();
      return normalizedModel === pattern || normalizedModel.includes(pattern);
    })
    .sort((a, b) => b.model_pattern.length - a.model_pattern.length);
  return candidates[0] ?? null;
}

function pushLine(
  items: CostLineItem[],
  type: CostLineItem['type'],
  quantity: number,
  unit: CostLineItem['unit'],
  unitPriceUsd: number
): void {
  const qty = roundQuantity(quantity);
  if (qty <= 0 || unitPriceUsd <= 0) return;
  items.push({
    type,
    quantity: qty,
    unit,
    unit_price_usd: unitPriceUsd,
    amount_usd: roundMoney((qty / (unit === 'search' ? 1000 : 1_000_000)) * unitPriceUsd),
  });
}

export function calculateUsageCost(params: {
  provider: CostProvider;
  model: string;
  usage: UsageForCost;
  pricing: AiPricingConfig;
}): CalculatedCost {
  const { provider, model, usage, pricing } = params;

  // Provider-reported totals are authoritative when available.
  if (typeof usage.provider_cost_usd === 'number' && usage.provider_cost_usd >= 0) {
    return {
      line_items: [
        {
          type: 'other',
          quantity: 1,
          unit: 'call',
          unit_price_usd: roundMoney(usage.provider_cost_usd),
          amount_usd: roundMoney(usage.provider_cost_usd),
        },
      ],
      total_cost_usd: roundMoney(usage.provider_cost_usd),
      cost_source: 'metered',
      pricing_version: pricing.version,
    };
  }

  const price = resolveModelPrice(provider, model, pricing);
  if (!price) {
    return {
      line_items: [],
      total_cost_usd: 0,
      cost_source: 'unknown',
      pricing_version: pricing.version,
    };
  }

  const cacheRead = Math.max(0, usage.cache_read_tokens ?? 0);
  // Anthropic reports non-cached input separately. OpenAI/Gemini include
  // cached tokens inside the prompt token count, so subtract to avoid double
  // charging the cached portion at full input price.
  const uncachedInput =
    provider === 'anthropic'
      ? Math.max(0, usage.input_tokens)
      : Math.max(0, usage.input_tokens - cacheRead);

  const lineItems: CostLineItem[] = [];
  pushLine(lineItems, 'input', uncachedInput, 'token', price.input_per_1m);
  pushLine(lineItems, 'output', usage.output_tokens, 'token', price.output_per_1m);
  pushLine(
    lineItems,
    'cache_read',
    cacheRead,
    'token',
    price.cache_read_per_1m ?? 0
  );
  pushLine(
    lineItems,
    'cache_write',
    usage.cache_write_tokens ?? 0,
    'token',
    price.cache_write_per_1m ?? 0
  );
  pushLine(
    lineItems,
    'web_search',
    usage.web_search_count ?? 0,
    'search',
    price.web_search_per_1k ?? 0
  );

  const total = roundMoney(
    lineItems.reduce((sum, item) => sum + item.amount_usd, 0)
  );

  return {
    line_items: lineItems,
    total_cost_usd: total,
    cost_source: lineItems.length > 0 ? 'estimated' : 'unknown',
    pricing_version: pricing.version,
  };
}

export function formatUsd(value: number, digits = 4): string {
  return `$${value.toFixed(digits)}`;
}

export function formatCompactNumber(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
  return String(Math.round(value));
}

export function summarizeOrgCosts(events: AiCostEvent[]): OrgCostOverview {
  const byRun = new Map<string, OrgCostRun>();
  let totalCost = 0;
  let totalCalls = 0;

  for (const event of events) {
    totalCost += event.total_cost_usd;
    totalCalls += 1;
    const key = event.audit_id?.trim() || 'no-audit';
    const existing = byRun.get(key);
    if (existing) {
      existing.cost_usd = Math.round((existing.cost_usd + event.total_cost_usd) * 1e6) / 1e6;
      existing.calls += 1;
      if (event.timestamp < existing.first_at) existing.first_at = event.timestamp;
      if (event.timestamp > existing.last_at) existing.last_at = event.timestamp;
    } else {
      byRun.set(key, {
        audit_id: key,
        brand_name: event.brand_name,
        audit_level: event.audit_level,
        first_at: event.timestamp,
        last_at: event.timestamp,
        cost_usd: Math.round(event.total_cost_usd * 1e6) / 1e6,
        calls: 1,
      });
    }
  }

  const runs = Array.from(byRun.values()).sort((a, b) =>
    b.last_at.localeCompare(a.last_at)
  );
  const measuredRuns = runs.filter((run) => run.audit_id !== 'no-audit');
  const lastRun = measuredRuns[0] ?? runs[0] ?? null;
  const total = Math.round(totalCost * 1e6) / 1e6;
  const measuredCost = measuredRuns.reduce((sum, run) => sum + run.cost_usd, 0);

  return {
    totals: {
      cost_usd: total,
      calls: totalCalls,
      runs: measuredRuns.length,
      average_per_run:
        measuredRuns.length > 0
          ? Math.round((measuredCost / measuredRuns.length) * 1e6) / 1e6
          : 0,
      last_run_cost: lastRun?.cost_usd ?? 0,
      last_run_at: lastRun?.last_at ?? null,
    },
    runs,
    generated_at: new Date().toISOString(),
  };
}
