# Entity Index

## Entities

This project has no database/ORM. Domain entities are TypeScript interfaces in `src/types/audit.ts`; persistence is a JSON array in `data/audits.json`.

| Entity | Path | Repository | Module | Related Migrations | Notes |
|---|---|---|---|---|---|
| `AuditRun` | `src/types/audit.ts` | `AuditStore` (`server/store.ts`) | audit | none | Root aggregate: id, config, status, technical, questions, responses, scores, synthesis, blueprint, timestamps |
| `AuditRunConfig` | `src/types/audit.ts` | `AuditStore.create` | audit | none | website_url, brand_name, aliases, competitors, market, industry, question_count, repeat_count, platforms, max_crawl_pages, audit_level |
| `DetectedSiteIdentity` | `src/types/audit.ts` | `detectSiteIdentityWithLLM` / `buildFallbackSiteIdentity` | identity | none | brand_name, brand_aliases, market, industry, language, confidence, source |
| `AuditQuestion` | `src/types/audit.ts` | nested in `AuditRun.questions` | questions | none | text, category, has_brand_name, max_level, approved |
| `AIResponseRecord` | `src/types/audit.ts` | nested in `AuditRun.responses` | collection | none | question_id, platform, model, run_index, raw_response, citations, tokens, latency, status, analysis |
| `ResponseAnalysis` | `src/types/audit.ts` | `classifyAIResponseWithLLM` | analysis | none | brand_mentioned/position, visibility_level, top3/5/10, cited sources, providers, attributes, evidence, confidence, human_label |
| `CitationItem` | `src/types/audit.ts` | `resolveAndVerifyCitations` | citations | none | url, title, domain, is_brand_domain, original_url, http_status, is_alive |
| `ProviderMention` | `src/types/audit.ts` | nested in `ResponseAnalysis` | analysis | none | name, position, recommended |
| `HumanReviewLabel` | `src/types/audit.ts` | `saveHumanQALabel` | QA | none | human override for brand_mentioned/visibility_level/is_top3 + notes/timestamp |
| `TechnicalAuditResult` | `src/types/audit.ts` | `crawlAndAuditWebsite` | technical | none | total_score, readiness_tier, robots/sitemap facts, dimensions, checks, pages, site context |
| `TechCheckItem` | `src/types/audit.ts` | `server/crawler.ts` | technical | none | id D1-1…D6-2, criterion, result pass/partial/fail/na, score/max, evidence |
| `TechDimensionSummary` | `src/types/audit.ts` | `server/crawler.ts` | technical | none | D1…D6 aggregate score/percentage |
| `CrawledPageSummary` | `src/types/audit.ts` | `server/crawler.ts` | technical | none | URL, status, title, words, headings, JSON-LD, FAQ/table/date, JS-shell flag |
| `AuditScores` | `src/types/audit.ts` | `computeAuditScores` | scoring | none | GEO total, technical/visibility, branded/unbranded, rates, by platform/category, competitors, telemetry, QA agreement |
| `ScopeScore` | `src/types/audit.ts` | `computeAuditScores` | scoring | none | Per-platform/category score + sample count + CI + rates |
| `CompetitorSummary` | `src/types/audit.ts` | `computeAuditScores` | scoring | none | name, normalized key, is_self, mentions, recommendations, avg_position, share_of_mentions |
| `PlatformTelemetry` | `src/types/audit.ts` | `computeAuditScores` | scoring | none | calls, success/fail, citation rate, tokens, avg latency |
| `QAAgreementMetrics` | `src/types/audit.ts` | `computeAuditScores` | QA | none | Reviewed count + agreement % for brand mention/top3/visibility level |
| `ActionPlanItem` | `src/types/audit.ts` | `ReportSynthesis` | synthesis | none | code, title, description, category, priority, effort, rationale, evidence_ref |
| `ReportSynthesis` | `src/types/audit.ts` | `synthesizeActionPlanWithLLM` | synthesis | none | executive_summary, top_findings, strengths, weaknesses, action_plan, generated_at |
| `ReportBlueprint` | `src/types/audit.ts` | `generateReportBlueprintWithLLM` / fallback | blueprint | none | value pitch, proposed sections, target KPIs, sample queries |
| `ServerCapabilities` | `src/types/audit.ts` | `getServerCapabilities` | config | none | Booleans for gemini/chatgpt/claude/deepseek key presence |

## Persistence Files

| File | Format | Owner | Notes |
|---|---|---|---|
| `data/audits.json` | `AuditRun[]` (pretty JSON) | `server/store.ts` | Rewritten on every create/update/delete; sorted newest first; Docker volume `geospot_data:/app/data` |
| `data/ai-cache.json` | `{ responses, classifications, blueprints }` | `server/aiCache.ts` | 24h TTL, max 500 entries per bucket, sha256 keys; Docker volume `geospot_data:/app/data` |

## Status Values

`created → crawling → questions_ready → awaiting_approval → collecting → analyzing → scoring → reporting → done` (or `failed` / `partial`).
