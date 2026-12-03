import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateUsageCost, resolveModelPrice } from './cost';
import type { AiPricingConfig } from '../types/cost';

const pricing: AiPricingConfig = {
  version: 'test-v1',
  currency: 'USD',
  models: [
    {
      provider: 'anthropic',
      model_pattern: 'claude-haiku-5-5',
      input_per_1m: 1,
      output_per_1m: 5,
      cache_read_per_1m: 0.1,
      cache_write_per_1m: 1.25,
      web_search_per_1k: 10,
    },
    {
      provider: 'openai',
      model_pattern: 'gpt-4.1-mini',
      input_per_1m: 0.4,
      output_per_1m: 1.6,
      cache_read_per_1m: 0.1,
    },
  ],
};

test('resolves the most specific model price', () => {
  const price = resolveModelPrice('anthropic', 'claude-haiku-5-5-20260101', pricing);
  assert.equal(price?.model_pattern, 'claude-haiku-5-5');
});

test('calculates Anthropic input/output/cache/search line items', () => {
  const result = calculateUsageCost({
    provider: 'anthropic',
    model: 'claude-haiku-5-5',
    usage: {
      input_tokens: 1_000_000,
      output_tokens: 100_000,
      cache_read_tokens: 500_000,
      cache_write_tokens: 200_000,
      web_search_count: 2,
    },
    pricing,
  });

  assert.equal(result.cost_source, 'estimated');
  assert.equal(result.total_cost_usd, 1.82);
  assert.deepEqual(
    result.line_items.map((item) => item.type),
    ['input', 'output', 'cache_read', 'cache_write', 'web_search']
  );
});

test('subtracts cached tokens from OpenAI prompt tokens', () => {
  const result = calculateUsageCost({
    provider: 'openai',
    model: 'gpt-4.1-mini',
    usage: {
      input_tokens: 1_000_000,
      output_tokens: 0,
      cache_read_tokens: 400_000,
    },
    pricing,
  });

  assert.equal(result.line_items.find((item) => item.type === 'input')?.quantity, 600_000);
  assert.equal(result.total_cost_usd, 0.28);
});

test('uses provider-reported cost when present', () => {
  const result = calculateUsageCost({
    provider: 'openrouter',
    model: 'unknown/model',
    usage: {
      input_tokens: 100,
      output_tokens: 100,
      provider_cost_usd: 0.0123,
    },
    pricing,
  });
  assert.equal(result.cost_source, 'metered');
  assert.equal(result.total_cost_usd, 0.0123);
  assert.equal(result.line_items[0].type, 'other');
});

test('marks missing model price as unknown instead of inventing a cost', () => {
  const result = calculateUsageCost({
    provider: 'openai',
    model: 'not-priced',
    usage: { input_tokens: 100, output_tokens: 100 },
    pricing,
  });
  assert.equal(result.cost_source, 'unknown');
  assert.equal(result.total_cost_usd, 0);
  assert.deepEqual(result.line_items, []);
});
