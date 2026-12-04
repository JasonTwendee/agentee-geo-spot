import assert from 'node:assert/strict';
import test from 'node:test';
import { buildIabMetrics, iabMeasurementGrade, type IabAuditInput } from './iab';

function makeAudit(overrides: Partial<IabAuditInput> = {}): IabAuditInput {
  return {
    questions: Array.from({ length: 50 }, (_, index) => ({
      id: `q-${index}`,
      text: `Question ${index}`,
      category: (['brand', 'comparison', 'category', 'buying_advice', 'problem_solving'] as const)[
        index % 5
      ],
      has_brand_name: index % 5 < 2,
      max_level: 'recommended' as const,
      approved: true,
    })),
    config: {
      brand_name: 'Twendee',
      website_url: 'https://twendeesoft.com',
      brand_aliases: [],
      competitors: [],
      market: 'Việt Nam',
      industry: 'Software',
      question_count: 50,
      repeat_count: 3,
      platforms: ['claude'],
      max_crawl_pages: 30,
    },
    responses: [
      {
        id: 'r1',
        question_id: 'q-0',
        platform: 'claude',
        model: 'claude',
        run_index: 1,
        timestamp: '2026-11-27T00:00:00.000Z',
        raw_response: '',
        citations: [],
        tokens_in: 1,
        tokens_out: 1,
        latency_ms: 100,
        status: 'success',
        analysis: {
          brand_mentioned: true,
          brand_position: 1,
          visibility_level: 'recommended',
          is_top3: true,
          is_top5: true,
          is_top10: true,
          brand_url_cited: true,
          cited_sources: [],
          providers_listed: [],
          answer_type: 'recommendation',
          brand_attributes: { positive: ['nhanh'], negative: ['thiếu giá'] },
          evidence_quote: 'Twendee',
          confidence: 0.9,
        },
      },
      {
        id: 'r2',
        question_id: 'q-1',
        platform: 'claude',
        model: 'claude',
        run_index: 2,
        timestamp: '2026-11-27T00:01:00.000Z',
        raw_response: '',
        citations: [],
        tokens_in: 1,
        tokens_out: 1,
        latency_ms: 100,
        status: 'success',
        analysis: {
          brand_mentioned: true,
          brand_position: 3,
          visibility_level: 'evaluated',
          is_top3: true,
          is_top5: true,
          is_top10: true,
          brand_url_cited: false,
          cited_sources: [],
          providers_listed: [],
          answer_type: 'comparison',
          brand_attributes: { positive: [], negative: ['thiếu case study'] },
          evidence_quote: 'Twendee',
          confidence: 0.8,
        },
      },
    ],
    scores: {
      geo_total: 50,
      technical_score: 70,
      visibility_score: 40,
      visibility_ci_margin: 5,
      branded_score: 60,
      branded_count: 2,
      unbranded_score: 20,
      unbranded_count: 1,
      mentioned_rate: 100,
      recommended_rate: 50,
      top3_rate: 100,
      top5_rate: 100,
      top10_rate: 100,
      cited_rate: 50,
      replaced_rate: 0,
      valid_responses_count: 2,
      missing_responses_count: 0,
      scored_question_count: 2,
      negative_mention_count: 0,
      formula_version: 'test',
      sample_ledger: {
        expected_responses: 2,
        collected_responses: 2,
        valid_responses: 2,
        excluded_responses: 0,
        failed_responses: 0,
        not_collected_responses: 0,
        unmatched_responses: 0,
        retry_responses: 0,
        negative_mention_count: 0,
        question_count: 2,
        branded_question_count: 2,
        unbranded_question_count: 0,
        platforms: [],
        exclusion_reasons: [],
      },
      by_platform: [],
      by_category: [],
      competitors: [
        {
          name: 'Twendee',
          normalized_key: 'twendee',
          is_self: true,
          mentions: 2,
          recommendations: 1,
          avg_position: 2,
          share_of_mentions: 40,
        },
      ],
      positive_attributes: [{ text: 'nhanh', count: 1 }],
      negative_attributes: [{ text: 'thiếu giá', count: 1 }],
      telemetry: [],
      qa_agreement: {
        reviewed_count: 0,
        brand_mentioned_agreement: null,
        is_top3_agreement: null,
        visibility_level_agreement: null,
      },
    },
    ...overrides,
  };
}

test('builds 4P metrics from response analysis', () => {
  const metrics = buildIabMetrics(makeAudit(), { delta: 2.9 });
  assert.ok(metrics);
  assert.equal(metrics.presence.mentionRate, 100);
  assert.equal(metrics.presence.citationRate, 50);
  assert.equal(metrics.presence.shareOfVoice, 40);
  assert.equal(metrics.presence.momentum, 2.9);
  assert.equal(metrics.prominence.avgPosition, 2);
  assert.equal(metrics.prominence.buckets.find((bucket) => bucket.label === 'Top 1')?.count, 1);
  assert.equal(metrics.portrayal.mixed, 1);
  assert.equal(metrics.portrayal.negative, 1);
  assert.equal(metrics.portrayal.sentimentScore, 25);
  assert.equal(metrics.portrayal.officialSourceRate, 50);
  assert.equal(metrics.persuasion.recommendationStrength, 87.5);
  assert.equal(metrics.portrayal.hallucinationRate, null);
});

test('classifies 50+ queries with repeats as directional and smaller runs as exploratory', () => {
  const directional = iabMeasurementGrade(makeAudit());
  assert.equal(directional.level, 'Directional');
  assert.equal(directional.uniqueQueries, 50);

  const exploratory = iabMeasurementGrade(
    makeAudit({
      questions: makeAudit().questions.slice(0, 15),
      config: { ...makeAudit().config, question_count: 15, repeat_count: 2 },
    })
  );
  assert.equal(exploratory.level, 'Exploratory');
});

test('selective retry can upgrade a single-run high audit to directional', () => {
  const base = makeAudit({
    config: { ...makeAudit().config, repeat_count: 1 },
    responses: makeAudit().responses.filter((response) => response.run_index === 1),
  });
  assert.equal(iabMeasurementGrade(base).level, 'Exploratory');

  const selectiveBase = makeAudit({
    config: {
      ...makeAudit().config,
      repeat_count: 1,
      retry_question_count: 10,
      retry_runs: 2,
    },
    responses: makeAudit().responses.filter((response) => response.run_index === 1),
  });
  const selective = makeAudit({
    ...selectiveBase,
    responses: [
      ...selectiveBase.responses,
      { ...selectiveBase.responses[0], id: 'retry-1', run_index: 2 },
      { ...selectiveBase.responses[0], id: 'retry-2', run_index: 3 },
    ],
  });
  const grade = iabMeasurementGrade(selective);
  assert.equal(grade.level, 'Directional');
  assert.deepEqual(grade.selectiveRetry, { questions: 1, runs: 2 });
});
