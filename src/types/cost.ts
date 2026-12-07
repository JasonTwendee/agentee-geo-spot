export type CostProvider =
  | 'openai'
  | 'anthropic'
  | 'google'
  | 'deepseek'
  | 'openrouter'
  | 'opencode-go'
  | 'dataforseo';

export type CostPurpose =
  | 'collect'
  | 'questions'
  | 'classify'
  | 'synthesize'
  | 'identity'
  | 'blueprint'
  | 'local_profile'
  | 'review_profiles';

export type CostLineType =
  | 'input'
  | 'output'
  | 'cache_read'
  | 'cache_write'
  | 'web_search'
  | 'other';

export type CostSource = 'metered' | 'estimated' | 'unknown';

export interface CostLineItem {
  type: CostLineType;
  quantity: number;
  unit: 'token' | 'search' | 'call';
  unit_price_usd: number;
  amount_usd: number;
}

export interface AiCostEvent {
  id: string;
  timestamp: string;
  org_id: string;
  audit_id?: string;
  brand_name?: string;
  audit_level?: 'low' | 'medium' | 'high';
  provider: CostProvider;
  platform: string;
  model: string;
  purpose: CostPurpose;
  question_id?: string;
  response_id?: string;
  status: 'success' | 'error';
  usage: {
    input_tokens: number;
    output_tokens: number;
    cache_read_tokens?: number;
    cache_write_tokens?: number;
    web_search_count?: number;
    provider_cost_usd?: number;
  };
  pricing_version: string;
  line_items: CostLineItem[];
  total_cost_usd: number;
  cost_source: CostSource;
  error_message?: string;
}

export interface ModelPrice {
  provider: CostProvider;
  model_pattern: string;
  input_per_1m: number;
  output_per_1m: number;
  cache_read_per_1m?: number;
  cache_write_per_1m?: number;
  web_search_per_1k?: number;
  effective_from?: string;
  source?: string;
}

export interface AiPricingConfig {
  version: string;
  currency: 'USD';
  models: ModelPrice[];
}

export interface CostReportFilters {
  from?: string;
  to?: string;
  org_id?: string;
  audit_id?: string;
  brand?: string;
  model?: string;
  provider?: string;
  purpose?: string;
  status?: string;
}

export interface CostGroup {
  key: string;
  label: string;
  cost_usd: number;
  calls: number;
}

export interface CostReport {
  totals: {
    cost_usd: number;
    calls: number;
    input_tokens: number;
    output_tokens: number;
    cache_read_tokens: number;
    cache_write_tokens: number;
    web_search_count: number;
    unknown_calls: number;
  };
  groups: {
    by_model: CostGroup[];
    by_provider: CostGroup[];
    by_purpose: CostGroup[];
    by_audit: CostGroup[];
    by_day: CostGroup[];
  };
  events: AiCostEvent[];
  pricing_version: string;
  generated_at: string;
}

export interface OrgCostRun {
  audit_id: string;
  brand_name?: string;
  audit_level?: string;
  first_at: string;
  last_at: string;
  cost_usd: number;
  calls: number;
}

export interface OrgCostOverview {
  totals: {
    cost_usd: number;
    calls: number;
    runs: number;
    average_per_run: number;
    last_run_cost: number;
    last_run_at: string | null;
  };
  runs: OrgCostRun[];
  generated_at: string;
}
