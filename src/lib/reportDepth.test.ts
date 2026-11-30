import test from 'node:test';
import assert from 'node:assert/strict';
import { getReportDepth, getReportDepthForConfig, REPORT_DEPTHS } from './reportDepth';

test('report depth differentiates low, medium and high', () => {
  assert.equal(getReportDepth('low').competitorLimit, 3);
  assert.equal(getReportDepth('low').recommendationLimit, 3);
  assert.equal(getReportDepth('low').appendix, 'none');
  assert.equal(getReportDepth('low').showIab, false);
  assert.equal(getReportDepth('low').showTechnicalSection, false);
  assert.equal(getReportDepth('low').showMethodology, false);

  assert.equal(getReportDepth('medium').competitorLimit, 5);
  assert.equal(getReportDepth('medium').recommendationLimit, 10);
  assert.equal(getReportDepth('medium').appendix, 'summary');
  assert.equal(getReportDepth('medium').showIab, true);
  assert.equal(getReportDepth('medium').showQuestionGroupAnalysis, false);
  assert.equal(getReportDepth('medium').showMethodology, true);

  assert.equal(getReportDepth('high').competitorLimit, 10);
  assert.ok(getReportDepth('high').recommendationLimit > 10);
  assert.equal(getReportDepth('high').appendix, 'full');
  assert.equal(getReportDepth('high').showQuestionGroupAnalysis, true);
});

test('infers report depth for legacy audits without audit_level', () => {
  assert.equal(getReportDepthForConfig({ question_count: 50, repeat_count: 3 }).level, 'high');
  assert.equal(getReportDepthForConfig({ question_count: 25, repeat_count: 2 }).level, 'medium');
  assert.equal(getReportDepthForConfig({ question_count: 10, repeat_count: 2 }).level, 'medium');
});

test('report depth defaults to medium for old audits', () => {
  assert.equal(getReportDepth(undefined).level, 'medium');
  assert.equal(getReportDepth(null).level, 'medium');
  assert.equal(getReportDepth('unknown').level, 'medium');
  assert.equal(REPORT_DEPTHS.high.label, 'GEO Strategy Audit');
});
