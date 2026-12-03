import type { CompetitorAnalysis } from './competitor';

export type AuditStatus =
  | 'created'
  | 'crawling'
  | 'questions_ready'
  | 'awaiting_approval'
  | 'collecting'
  | 'analyzing'
  | 'scoring'
  | 'reporting'
  | 'done'
  | 'failed'
  | 'partial';

export type AIPlatform = 'gemini' | 'chatgpt' | 'claude' | 'deepseek';

export type AuditLevel = 'low' | 'medium' | 'high';

export type BusinessType =
  | 'local_service'
  | 'healthcare'
  | 'hospitality'
  | 'b2b_software'
  | 'saas'
  | 'ecommerce'
  | 'professional_service'
  | 'other';

export type QuestionCategory =
  | 'brand'
  | 'comparison'
  | 'category'
  | 'buying_advice'
  | 'problem_solving';

export type VisibilityLevel =
  | 'recommended'
  | 'evaluated'
  | 'positioned'
  | 'linked'
  | 'mentioned'
  | 'source_only'
  | 'absent';

export type BrandMentionType =
  | 'none'
  | 'negative_absence'
  | 'neutral_listing'
  | 'evaluated'
  | 'recommended';

export type SentimentLabel =
  | 'positive'
  | 'neutral'
  | 'mixed'
  | 'negative'
  | 'insufficient_info';

export type PositionBasis = 'explicit_rank' | 'none';

export type TechDimensionCode = 'D1' | 'D2' | 'D3' | 'D4' | 'D5' | 'D6';

export type TechCheckResult = 'pass' | 'partial' | 'fail' | 'na';

export interface TechCheckItem {
  id: string;
  dimension: TechDimensionCode;
  criterion: string;
  description: string;
  result: TechCheckResult;
  score: number;
  max_score: number;
  evidence_url?: string;
  evidence_excerpt?: string;
}

export interface TechDimensionSummary {
  code: TechDimensionCode;
  name: string;
  score: number;
  max_score: number;
  percentage: number;
}

export interface CrawledPageSummary {
  url: string;
  status_code: number;
  title: string;
  word_count: number;
  headings_count: number;
  has_json_ld: boolean;
  schema_types: string[];
  postal_address?: string;
  pdf_links_count: number;
  has_faq_pattern: boolean;
  has_table: boolean;
  has_date_modified: boolean;
  is_js_shell: boolean;
}

export interface LocalBusinessProfile {
  name: string;
  rating?: number;
  reviews_count?: number;
  address?: string;
  category?: string;
  category_vi?: string;
  phone?: string;
  place_id?: string;
  url?: string;
  source: 'dataforseo_google_maps';
  fetched_at: string;
  cost_usd?: number;
}

export interface TechnicalAuditResult {
  total_score: number;
  readiness_tier: string;
  business_type?: BusinessType;
  local_business?: LocalBusinessProfile;
  pages_crawled: number;
  robots_txt_found: boolean;
  robots_blocks_ai: string[];
  sitemap_found: boolean;
  sitemap_urls_count: number;
  dimensions: TechDimensionSummary[];
  checks: TechCheckItem[];
  pages: CrawledPageSummary[];
  site_context_summary: string;
  crawled_at: string;
}

export interface AuditQuestion {
  id: string;
  text: string;
  /** Vietnamese translation for display; `text` remains the market-language query sent to AI. */
  text_vi?: string;
  category: QuestionCategory;
  has_brand_name: boolean;
  /** Validation flags from the brand-leak guard: brand_leak | missing_brand. */
  validation_flags?: string[];
  max_level: VisibilityLevel;
  approved: boolean;
}

export interface CitationItem {
  url: string;
  title: string;
  domain: string;
  is_brand_domain: boolean;
  original_url?: string;
  http_status?: number;
  is_alive?: boolean;
}

export interface ProviderMention {
  name: string;
  position: number;
  recommended: boolean;
}

export interface HumanReviewLabel {
  brand_mentioned: boolean;
  visibility_level: VisibilityLevel;
  is_top3: boolean;
  reviewed_at: string;
  notes?: string;
}

export interface ResponseAnalysis {
  brand_mentioned: boolean;
  brand_mention_type?: BrandMentionType;
  recommendation_strength?: number;
  position_basis?: PositionBasis;
  sentiment?: SentimentLabel;
  brand_position: number | null;
  visibility_level: VisibilityLevel;
  is_top3: boolean;
  is_top5?: boolean;
  is_top10?: boolean;
  brand_url_cited: boolean;
  cited_sources: CitationItem[];
  providers_listed: ProviderMention[];
  answer_type: 'recommendation' | 'comparison' | 'informational' | 'directory' | 'other';
  brand_attributes: {
    positive: string[];
    negative: string[];
    information_gap?: string[];
  };
  evidence_quote: string;
  evidence_quote_vi?: string;
  confidence: number;
  human_label?: HumanReviewLabel;
  reviewed?: boolean;
}

export interface AIResponseRecord {
  id: string;
  org_id?: string;
  question_id: string;
  platform: AIPlatform;
  model: string;
  run_index: number;
  timestamp: string;
  raw_response: string;
  citations: CitationItem[];
  tokens_in: number;
  tokens_out: number;
  cache_read_tokens?: number;
  cache_write_tokens?: number;
  /** Anthropic web-search requests reported in usage, when available. */
  web_search_count?: number;
  /** Provider-reported total cost (OpenRouter/DataForSEO), when available. */
  provider_cost_usd?: number;
  latency_ms: number;
  status: 'success' | 'error' | 'missing_key';
  error_message?: string;
  analysis?: ResponseAnalysis;
}

export interface ScopeScore {
  scope_key: string;
  label: string;
  score: number;
  sample_count: number;
  ci_margin: number;
  mentioned_rate?: number;
  recommended_rate?: number;
  top3_rate?: number;
  top5_rate?: number;
  top10_rate?: number;
  cited_rate?: number;
  replaced_rate?: number;
}

export interface CompetitorSummary {
  name: string;
  normalized_key: string;
  is_self?: boolean;
  mentions: number;
  recommendations: number;
  avg_position: number | null;
  /** Share of voice: mentions / total brand mentions in the same response set. */
  share_of_mentions: number;
  /** Coverage: responses mentioning this brand / valid responses. */
  mention_coverage?: number;
  /** Recommendations / total brand recommendations in the same response set. */
  recommendation_share?: number;
  /** Tỷ lệ câu trả lời AI chủ động gợi ý đối thủ này. */
  recommendation_rate?: number;
  /** Tỷ lệ câu trả lời AI chọn đối thủ này khi không chọn thương hiệu. */
  win_rate?: number;
  /** Đối thủ dẫn đầu theo số lần được gợi ý. */
  is_leader?: boolean;
}

export interface PlatformTelemetry {
  platform: AIPlatform;
  total_calls: number;
  success_calls: number;
  failed_calls: number;
  citation_rate: number;
  tokens_in: number;
  tokens_out: number;
  avg_latency_ms: number;
}

export interface QAAgreementMetrics {
  reviewed_count: number;
  brand_mentioned_agreement: number | null;
  is_top3_agreement: number | null;
  visibility_level_agreement: number | null;
}

export interface AuditScores {
  geo_total: number;
  technical_score: number;
  visibility_score: number;
  visibility_ci_margin: number;
  branded_score: number | null;
  branded_count: number;
  unbranded_score: number | null;
  unbranded_count: number;
  /** Headline v2: score on unbranded questions only. */
  discovery_score?: number;
  /** Headline v2: score on branded questions only. */
  brand_defense_score?: number | null;
  /** Share of voice: self mentions / all brand mentions. */
  mention_share?: number;
  /** Recommendations / all brand recommendations. */
  recommendation_share?: number;
  /** Scope rates, so the report never attributes the overall rate to one segment. */
  branded_mentioned_rate?: number;
  unbranded_mentioned_rate?: number;
  branded_recommended_rate?: number;
  unbranded_recommended_rate?: number;
  mentioned_rate: number;
  recommended_rate: number;
  top3_rate: number;
  top5_rate: number;
  top10_rate: number;
  cited_rate: number;
  replaced_rate: number;
  valid_responses_count: number;
  missing_responses_count: number;
  by_platform: ScopeScore[];
  by_category: ScopeScore[];
  competitors: CompetitorSummary[];
  positive_attributes: Array<{ text: string; text_vi?: string; count: number }>;
  negative_attributes: Array<{ text: string; text_vi?: string; count: number }>;
  telemetry: PlatformTelemetry[];
  qa_agreement: QAAgreementMetrics;
}

export interface ActionPlanItem {
  code: string;
  title: string;
  description: string;
  category: 'technical' | 'content' | 'brand';
  priority: 'high' | 'medium' | 'low';
  effort: 'S' | 'M' | 'L';
  rationale: string;
  evidence_ref: string;
}

export interface ReportSynthesis {
  executive_summary: string;
  top_findings: string[];
  strengths: string[];
  weaknesses: string[];
  action_plan: ActionPlanItem[];
  competitor_analysis?: CompetitorAnalysis;
  generated_at: string;
}

export interface ReportBlueprintSection {
  id: string;
  title: string;
  description: string;
  key_metrics: string[];
}

export interface ReportBlueprintKPI {
  name: string;
  target_hint: string;
  why_it_matters: string;
}

export interface ReportBlueprint {
  executive_value_pitch: string;
  proposed_sections: ReportBlueprintSection[];
  target_kpis: ReportBlueprintKPI[];
  sample_queries_preview: string[];
  generated_at: string;
}

export interface AuditRunConfig {
  website_url: string;
  brand_name: string;
  brand_aliases: string[];
  competitors: string[];
  market: string;
  industry: string;
  industry_vi?: string;
  business_type?: BusinessType;
  question_count: number;
  repeat_count: number;
  platforms: AIPlatform[];
  max_crawl_pages: number;
  selected_sections?: string[];
  audit_level?: AuditLevel;
  retry_question_count?: number;
  retry_runs?: number;
}

export interface NewAuditInput {
  website_url: string;
  audit_level: AuditLevel;
  platforms: AIPlatform[];
}

export interface DetectedSiteIdentity {
  brand_name: string;
  brand_aliases: string[];
  market: string;
  industry: string;
  business_type?: BusinessType;
  language?: string;
  confidence: number;
  source?: 'llm' | 'heuristic';
}

export interface AuditRun {
  id: string;
  org_id?: string;
  is_sample?: boolean;
  config: AuditRunConfig;
  status: AuditStatus;
  progress_message?: string;
  error_message?: string;
  created_at: string;
  updated_at: string;
  blueprint?: ReportBlueprint;
  technical?: TechnicalAuditResult;
  questions: AuditQuestion[];
  responses: AIResponseRecord[];
  scores?: AuditScores;
  synthesis?: ReportSynthesis;
}

export interface ServerCapabilities {
  gemini: boolean;
  chatgpt: boolean;
  claude: boolean;
  deepseek: boolean;
  preferred?: AIPlatform;
}
