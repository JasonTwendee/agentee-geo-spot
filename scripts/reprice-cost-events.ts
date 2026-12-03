import { costStore } from '../server/costStore.ts';
import { calculateUsageCost } from '../src/lib/cost.ts';
import { providerForPlatform } from '../server/costStore.ts';

const pricing = costStore.getPricing();
const events = costStore.list();
let updated = 0;
let unknown = 0;
let total = 0;

for (const event of events) {
  // Provider-reported totals are authoritative; do not overwrite them.
  if (event.cost_source === 'metered' && event.usage.provider_cost_usd !== undefined) {
    total += event.total_cost_usd;
    continue;
  }
  const recalculated = calculateUsageCost({
    provider: providerForPlatform(event.platform, event.model),
    model: event.model,
    usage: event.usage,
    pricing,
  });
  const next = {
    ...event,
    pricing_version: recalculated.pricing_version,
    line_items: recalculated.line_items,
    total_cost_usd: recalculated.total_cost_usd,
    cost_source: recalculated.cost_source,
  };
  if (next.cost_source === 'unknown') unknown += 1;
  total += next.total_cost_usd;
  costStore.upsert(next);
  updated += 1;
}

console.log(
  JSON.stringify(
    {
      events: events.length,
      updated,
      unknown,
      estimated_total_usd: Math.round(total * 1_000_000) / 1_000_000,
      pricing_version: pricing.version,
    },
    null,
    2
  )
);
