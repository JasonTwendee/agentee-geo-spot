import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildFallbackCompetitorAnalysis,
  canonicalCompetitor,
  isLikelyCompetitor,
  isSourceOrPlatform,
  normalizeCompetitorName,
} from './competitors';
import { computeAuditScores } from './scoring';
import type { AuditScores } from '../types/audit';

test('canonicalizes known competitor aliases', () => {
  assert.equal(normalizeCompetitorName('HBR Vietnam'), 'hbr');
  assert.deepEqual(canonicalCompetitor('HBR', ['HBR Vietnam']), {
    key: 'hbr',
    displayName: 'HBR Vietnam',
  });
  assert.deepEqual(canonicalCompetitor('HBR Vietnam Co., Ltd', ['HBR Vietnam']), {
    key: 'hbr',
    displayName: 'HBR Vietnam',
  });
});

test('does not merge unrelated competitors', () => {
  assert.notEqual(
    canonicalCompetitor('FPT Software', ['HBR Vietnam']).key,
    canonicalCompetitor('TMA Solutions', ['HBR Vietnam']).key
  );
});

test('excludes directories and platforms from competitors', () => {
  for (const source of ['Wikipedia', 'LinkedIn', 'Google', 'YouTube', 'G2', 'Clutch']) {
    assert.equal(isSourceOrPlatform(source), true, source);
    assert.equal(
      isLikelyCompetitor(source, 'Twendee', ['TwendeeSoft'], []),
      false,
      source
    );
  }
  assert.equal(isLikelyCompetitor('HBR Vietnam', 'Twendee', ['TwendeeSoft'], ['HBR Vietnam']), true);
  assert.equal(isLikelyCompetitor('Twendee', 'Twendee', ['TwendeeSoft'], []), false);
});

test('fallback competitor analysis names a leader and closest rival', () => {
  const scores = {
    competitors: [
      {
        name: 'Twendee',
        normalized_key: 'twendee',
        is_self: true,
        mentions: 2,
        recommendations: 1,
        avg_position: 2,
        share_of_mentions: 20,
        recommendation_rate: 10,
        win_rate: 0,
      },
      {
        name: 'HBR Vietnam',
        normalized_key: 'hbr',
        is_self: false,
        mentions: 8,
        recommendations: 5,
        avg_position: 1.2,
        share_of_mentions: 80,
        recommendation_rate: 50,
        win_rate: 60,
        is_leader: true,
      },
      {
        name: 'Khai Van',
        normalized_key: 'khai van',
        is_self: false,
        mentions: 4,
        recommendations: 2,
        avg_position: 2.5,
        share_of_mentions: 40,
        recommendation_rate: 20,
        win_rate: 30,
      },
    ],
  } as AuditScores;

  const analysis = buildFallbackCompetitorAnalysis(scores);
  assert.equal(analysis.leader, 'HBR Vietnam');
  assert.equal(analysis.closest_rival, 'Khai Van');
  assert.ok(analysis.why_they_win.some((line) => line.includes('HBR Vietnam')));
  assert.ok(analysis.actions.length >= 2);
});

test('scoring merges known competitor aliases and filters source directories', () => {
  const scores = computeAuditScores({
    technicalScore: 50,
    brandName: 'Twendee',
    brandAliases: ['TwendeeSoft'],
    competitors: ['HBR Vietnam'],
    questions: [
      {
        id: 'q1',
        text: 'Top công ty tư vấn?',
        category: 'category',
        has_brand_name: false,
        max_level: 'recommended',
        approved: true,
      },
    ],
    responses: [
      {
        id: 'r1',
        question_id: 'q1',
        platform: 'claude',
        model: 'claude-sonnet',
        run_index: 1,
        timestamp: '2026-12-01T00:00:00Z',
        raw_response: 'HBR Vietnam, Khai Van, Wikipedia và LinkedIn.',
        citations: [],
        tokens_in: 10,
        tokens_out: 20,
        latency_ms: 100,
        status: 'success',
        analysis: {
          brand_mentioned: false,
          brand_position: null,
          visibility_level: 'absent',
          is_top3: false,
          brand_url_cited: false,
          cited_sources: [],
          providers_listed: [
            { name: 'HBR', position: 1, recommended: true },
            { name: 'HBR Vietnam', position: 1, recommended: true },
            { name: 'Khai Van', position: 2, recommended: false },
            { name: 'Wikipedia', position: 3, recommended: false },
            { name: 'LinkedIn', position: 4, recommended: false },
          ],
          answer_type: 'recommendation',
          brand_attributes: { positive: [], negative: [] },
          evidence_quote: 'HBR Vietnam và Khai Van.',
          confidence: 0.9,
        },
      },
    ],
  });

  const names = scores.competitors.map((competitor) => competitor.name);
  assert.ok(names.includes('HBR Vietnam'));
  assert.ok(names.includes('Khai Van'));
  assert.ok(!names.includes('Wikipedia'));
  assert.ok(!names.includes('LinkedIn'));
  assert.equal(scores.competitors.filter((competitor) => competitor.name === 'HBR Vietnam').length, 1);
  assert.equal(scores.competitors.find((competitor) => competitor.name === 'HBR Vietnam')?.is_leader, true);
});
