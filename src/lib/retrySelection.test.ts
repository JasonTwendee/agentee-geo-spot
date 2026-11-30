import test from 'node:test';
import assert from 'node:assert/strict';
import { scoreRetryCandidates, selectRetryQuestionIds } from './retrySelection';
import type { AIResponseRecord, AuditQuestion, VisibilityLevel } from '../types/audit';

function question(id: string, category: AuditQuestion['category']): AuditQuestion {
  return {
    id,
    text: `Question ${id}`,
    category,
    has_brand_name: category === 'brand',
    max_level: category === 'brand' ? 'evaluated' : 'recommended',
    approved: true,
  };
}

function response(params: {
  questionId: string;
  platform: AIResponseRecord['platform'];
  mentioned?: boolean;
  level?: VisibilityLevel;
  confidence?: number;
  top3?: boolean;
  runIndex?: number;
}): AIResponseRecord {
  return {
    id: `resp-${params.questionId}-${params.platform}-${params.runIndex ?? 1}`,
    question_id: params.questionId,
    platform: params.platform,
    model: 'test',
    run_index: params.runIndex ?? 1,
    timestamp: '2026-11-30T00:00:00.000Z',
    raw_response: 'test',
    citations: [],
    tokens_in: 1,
    tokens_out: 1,
    latency_ms: 1,
    status: 'success',
    analysis: {
      brand_mentioned: params.mentioned ?? false,
      brand_position: null,
      visibility_level: params.level ?? 'absent',
      is_top3: params.top3 ?? false,
      is_top5: params.top3 ?? false,
      is_top10: params.top3 ?? false,
      brand_url_cited: false,
      cited_sources: [],
      providers_listed: [],
      answer_type: 'other',
      brand_attributes: { positive: [], negative: [] },
      evidence_quote: '',
      confidence: params.confidence ?? 0.9,
      reviewed: false,
    },
  };
}

test('selects questions with the strongest ambiguity signals first', () => {
  const questions = [
    question('q-brand', 'brand'),
    question('q-category', 'category'),
    question('q-compare', 'comparison'),
  ];
  const responses = [
    response({ questionId: 'q-brand', platform: 'chatgpt', mentioned: true, level: 'mentioned', confidence: 0.4 }),
    response({ questionId: 'q-brand', platform: 'claude', mentioned: false, level: 'absent', confidence: 0.9 }),
    response({ questionId: 'q-category', platform: 'chatgpt', mentioned: true, level: 'mentioned', confidence: 0.95 }),
    response({ questionId: 'q-category', platform: 'claude', mentioned: true, level: 'mentioned', confidence: 0.95 }),
    response({ questionId: 'q-compare', platform: 'chatgpt', mentioned: true, level: 'mentioned', confidence: 0.95 }),
    response({ questionId: 'q-compare', platform: 'claude', mentioned: true, level: 'linked', confidence: 0.95 }),
  ];

  const ranked = scoreRetryCandidates({ questions, responses });
  assert.equal(ranked[0].questionId, 'q-brand');
  assert.ok(ranked[0].ambiguityScore > ranked[1].ambiguityScore);
  assert.deepEqual(
    selectRetryQuestionIds({ questions, responses, limit: 2, expectedPlatforms: 2 }),
    ['q-brand', 'q-compare']
  );
});

test('does not retry uniform high-confidence questions', () => {
  const questions = [
    question('q-category', 'category'),
    question('q-brand', 'brand'),
    question('q-problem', 'problem_solving'),
    question('q-compare', 'comparison'),
  ];
  const responses = questions.flatMap((item) => [
    response({ questionId: item.id, platform: 'chatgpt', mentioned: true, level: 'mentioned' }),
    response({ questionId: item.id, platform: 'claude', mentioned: true, level: 'mentioned' }),
  ]);

  assert.deepEqual(
    selectRetryQuestionIds({ questions, responses, limit: 2, expectedPlatforms: 2 }),
    []
  );
  assert.equal(selectRetryQuestionIds({ questions, responses, limit: 0 }).length, 0);
});
