import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAppendixEvidenceSummary,
  buildGeoVerdict,
  calculateAnswerScore,
  computeAuditScores,
  detectBrandMention,
  getGeoHealth,
  getTechnicalReadinessTier,
  isDomainMatch,
  normalizeProviderName,
} from './scoring';
import type { AIResponseRecord, AuditQuestion } from '../types/audit';

test('detectBrandMention matches primary brand and aliases with boundaries', () => {
  assert.equal(
    detectBrandMention('Bạn nên tham khảo Twendee Software cho dự án AI.', 'Twendee', [
      'TwendeeSoft',
    ]),
    true
  );
  assert.equal(
    detectBrandMention('Website twendeesoft cũng được nhiều doanh nghiệp dùng.', 'Twendee', [
      'TwendeeSoft',
    ]),
    true
  );
  assert.equal(
    detectBrandMention('Các công ty như Accenture hoặc FPT Software rất nổi bật.', 'Twendee', [
      'TwendeeSoft',
    ]),
    false
  );
});

test('getGeoHealth maps GEO score to a customer-facing health label', () => {
  assert.deepEqual(getGeoHealth(80), { label: 'Tốt', tone: 'good' });
  assert.deepEqual(getGeoHealth(60), { label: 'Khá', tone: 'warn' });
  assert.deepEqual(getGeoHealth(45), { label: 'Cần cải thiện', tone: 'critical' });
  assert.deepEqual(getGeoHealth(20), { label: 'Yếu', tone: 'critical' });
});

test('buildGeoVerdict explains high mention but low recommendation', () => {
  const verdict = buildGeoVerdict({
    geoTotal: 73.3,
    brandedScore: 73.8,
    unbrandedScore: 52.8,
    mentionedRate: 93.4,
    recommendedRate: 14.8,
    replacedRate: 6.6,
  });
  assert.match(verdict, /biết tới bạn nhưng chưa chọn bạn/);
  assert.match(verdict, /93%/);
  assert.match(verdict, /15%/);
});

test('buildGeoVerdict flags a large mention-to-recommendation gap', () => {
  const verdict = buildGeoVerdict({
    geoTotal: 82,
    brandedScore: 75.5,
    unbrandedScore: 77.3,
    mentionedRate: 96.5,
    recommendedRate: 38.3,
    replacedRate: 2.6,
  });
  assert.match(verdict, /biết tới bạn nhưng chưa chọn bạn/);
  assert.match(verdict, /97%/);
  assert.match(verdict, /38%/);
});

test('buildGeoVerdict prefers the direct-only explanation when unbranded score is very low', () => {
  const verdict = buildGeoVerdict({
    geoTotal: 60,
    brandedScore: 82,
    unbrandedScore: 12,
    mentionedRate: 80,
    recommendedRate: 10,
    replacedRate: 20,
  });
  assert.match(verdict, /chỉ nhắc tới bạn khi người dùng đã biết đến thương hiệu/);
});

test('isDomainMatch matches exact domain and subdomains', () => {
  assert.equal(
    isDomainMatch('https://blog.twendeesoft.com/geo-guide', 'https://www.twendeesoft.com'),
    true
  );
  assert.equal(
    isDomainMatch('https://clutch.co/profile/twendee', 'https://twendeesoft.com'),
    false
  );
});

test('calculateAnswerScore respects max_achievable_level', () => {
  assert.equal(calculateAnswerScore('recommended', 'recommended'), 100);
  assert.equal(calculateAnswerScore('evaluated', 'recommended'), 80);
  assert.equal(calculateAnswerScore('positioned', 'positioned'), 100);
  assert.equal(calculateAnswerScore('absent', 'recommended'), 0);
});

test('getTechnicalReadinessTier returns correct tier bands', () => {
  assert.equal(getTechnicalReadinessTier(15), 'Kritisch');
  assert.equal(getTechnicalReadinessTier(32), 'Đầu tiên');
  assert.equal(getTechnicalReadinessTier(55), 'Đang xây dựng');
  assert.equal(getTechnicalReadinessTier(72), 'Vững');
  assert.equal(getTechnicalReadinessTier(85), 'Gần như sẵn sàng');
});

test('computeAuditScores separates branded vs unbranded, excludes failed calls, and computes GEO Total', () => {
  const questions: AuditQuestion[] = [
    {
      id: 'q1',
      text: 'Twendee làm dịch vụ gì?',
      category: 'brand',
      has_brand_name: true,
      max_level: 'recommended',
      approved: true,
    },
    {
      id: 'q2',
      text: 'Top công ty gia công phần mềm tại Việt Nam?',
      category: 'category',
      has_brand_name: false,
      max_level: 'recommended',
      approved: true,
    },
  ];

  const responses: AIResponseRecord[] = [
    {
      id: 'r1',
      question_id: 'q1',
      platform: 'gemini',
      model: 'gemini-4-hydrogen',
      run_index: 1,
      timestamp: '2026-11-22T00:00:00Z',
      raw_response: 'Twendee là công ty phát triển phần mềm và AI.',
      citations: [
        {
          url: 'https://twendeesoft.com/about',
          title: 'About Twendee',
          domain: 'twendeesoft.com',
          is_brand_domain: true,
        },
      ],
      tokens_in: 100,
      tokens_out: 200,
      latency_ms: 800,
      status: 'success',
      analysis: {
        brand_mentioned: true,
        brand_position: 1,
        visibility_level: 'recommended',
        is_top3: true,
        brand_url_cited: true,
        cited_sources: [],
        providers_listed: [{ name: 'Twendee', position: 1, recommended: true }],
        answer_type: 'recommendation',
        brand_attributes: { positive: ['Chuyên môn AI'], negative: [] },
        evidence_quote: 'Twendee là công ty phát triển phần mềm và AI.',
        confidence: 0.95,
      },
    },
    {
      id: 'r2',
      question_id: 'q2',
      platform: 'gemini',
      model: 'gemini-4-hydrogen',
      run_index: 1,
      timestamp: '2026-11-22T00:00:00Z',
      raw_response: 'FPT Software và TMA Solutions là hai đơn vị lớn.',
      citations: [],
      tokens_in: 120,
      tokens_out: 250,
      latency_ms: 900,
      status: 'success',
      analysis: {
        brand_mentioned: false,
        brand_position: null,
        visibility_level: 'absent',
        is_top3: false,
        brand_url_cited: false,
        cited_sources: [],
        providers_listed: [
          { name: 'FPT Software', position: 1, recommended: true },
          { name: 'TMA Solutions', position: 2, recommended: true },
        ],
        answer_type: 'directory',
        brand_attributes: { positive: [], negative: [] },
        evidence_quote: 'FPT Software và TMA Solutions là hai đơn vị lớn.',
        confidence: 0.9,
      },
    },
    {
      id: 'r3',
      question_id: 'q2',
      platform: 'chatgpt',
      model: 'gpt-4o-search',
      run_index: 1,
      timestamp: '2026-11-22T00:00:00Z',
      raw_response: '',
      citations: [],
      tokens_in: 0,
      tokens_out: 0,
      latency_ms: 0,
      status: 'error',
      error_message: 'Timeout',
    },
  ];

  const scores = computeAuditScores({
    technicalScore: 50,
    questions,
    responses,
    brandName: 'Twendee',
  });

  // Valid = 2, Missing = 1 (excluded from denominator!)
  assert.equal(scores.valid_responses_count, 2);
  assert.equal(scores.missing_responses_count, 1);
  assert.equal(scores.branded_score, 100);
  assert.equal(scores.unbranded_score, 0);
  assert.equal(scores.discovery_score, 0);
  assert.equal(scores.brand_defense_score, 100);
  assert.equal(scores.visibility_score, 50);
  // Share of voice is 1 self mention / 3 total brand mentions (self + FPT + TMA).
  assert.equal(scores.mention_share, 33.3);
  assert.equal(scores.recommendation_share, 33.3);
  // GEO Total = 0.4 * 50 + 0.6 * 50 = 50
  assert.equal(scores.geo_total, 50);
  assert.equal(scores.replaced_rate, 50);
  assert.equal(scores.top3_rate, 50);
  assert.equal(scores.top5_rate, 50);
  assert.equal(scores.top10_rate, 50);
  // Comparison matrix includes Twendee (self) + FPT Software + TMA Solutions = 3
  assert.equal(scores.competitors.length, 3);
  const selfRow = scores.competitors.find((c) => c.is_self);
  assert.ok(selfRow);
  assert.equal(selfRow.name, 'Twendee');
  assert.equal(selfRow.mentions, 1);
  // Per-platform breakdown rates populated
  assert.equal(scores.by_platform[0]?.mentioned_rate, 50);
  assert.equal(scores.by_platform[0]?.replaced_rate, 50);
  assert.equal(normalizeProviderName('FPT Software JSC'), 'fpt');
});

test('buildAppendixEvidenceSummary suppresses meta-notes and surfaces suggested competitors', () => {
  const absentItems: AIResponseRecord[] = [
    {
      id: 'r-abs',
      question_id: 'q8',
      platform: 'claude',
      model: 'claude-haiku-5-5',
      run_index: 1,
      timestamp: '2026-11-25T00:00:00Z',
      raw_response: '1. FPT Software - chuyên AI\n2. Rikkeisoft - giải pháp doanh nghiệp',
      citations: [],
      tokens_in: 100,
      tokens_out: 100,
      latency_ms: 500,
      status: 'success',
      analysis: {
        brand_mentioned: false,
        brand_position: null,
        visibility_level: 'absent',
        is_top3: false,
        brand_url_cited: false,
        cited_sources: [],
        providers_listed: [
          { name: 'FPT Software', position: 1, recommended: true },
          { name: 'Rikkeisoft', position: 2, recommended: false },
        ],
        answer_type: 'recommendation',
        brand_attributes: { positive: [], negative: [] },
        evidence_quote: 'Không có thông tin về thương hiệu này trong văn bản.',
        confidence: 0.9,
      },
    },
  ];

  const summary = buildAppendixEvidenceSummary(absentItems, 'Twendee Software', ['Twendee']);
  assert.equal(summary.quote, '');
  assert.deepEqual(summary.topSuggested, ['FPT Software', 'Rikkeisoft']);
});

