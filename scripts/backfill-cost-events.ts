import fs from 'node:fs';
import path from 'node:path';
import { costStore, createCostEvent } from '../server/costStore.ts';
import type { AuditRun } from '../src/types/audit.ts';

const auditsPath = path.resolve(process.cwd(), 'data/audits.json');
if (!fs.existsSync(auditsPath)) {
  console.error('Không tìm thấy data/audits.json');
  process.exit(1);
}

const audits = JSON.parse(fs.readFileSync(auditsPath, 'utf-8')) as AuditRun[];
let created = 0;
let skipped = 0;
let total = 0;

for (const audit of audits) {
  if (!audit?.config || !Array.isArray(audit.responses)) continue;
  for (const response of audit.responses) {
    if (response.status !== 'success') continue;
    if (!response.tokens_in && !response.tokens_out) continue;
    const id = `backfill-${audit.id}-${response.id}`;
    if (costStore.has(id)) {
      skipped += 1;
      continue;
    }
    const event = createCostEvent({
      orgId: audit.org_id || 'unknown',
      auditId: audit.id,
      brandName: audit.config.brand_name,
      auditLevel: audit.config.audit_level,
      platform: response.platform,
      model: response.model,
      purpose: 'collect',
      questionId: response.question_id,
      responseId: response.id,
      status: 'success',
      usage: {
        input_tokens: response.tokens_in,
        output_tokens: response.tokens_out,
        cache_read_tokens: response.cache_read_tokens,
        cache_write_tokens: response.cache_write_tokens,
        web_search_count: response.web_search_count,
        provider_cost_usd: response.provider_cost_usd,
      },
      timestamp: response.timestamp,
    });
    event.id = id;
    costStore.upsert(event);
    total += event.total_cost_usd;
    created += 1;
  }
}

console.log(
  JSON.stringify(
    {
      audits: audits.length,
      created,
      skipped,
      estimated_total_usd: Math.round(total * 1_000_000) / 1_000_000,
    },
    null,
    2
  )
);
