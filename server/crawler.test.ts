import test from 'node:test';
import assert from 'node:assert/strict';
import {
  scoreB2bEntitySignals,
  scoreTableAndListCoverage,
} from './crawler.ts';
import { reviewProfileUrlFromBreadcrumb } from './dataForSeo.ts';

test('D2-4 does not give a full score for lists when the site has no HTML tables', () => {
  const result = scoreTableAndListCoverage(0, 17, 30);
  assert.equal(result.score, 2);
  assert.equal(result.result, 'partial');
});

test('D2-4 gives a full score only when tables and lists are both represented', () => {
  const result = scoreTableAndListCoverage(6, 17, 30);
  assert.equal(result.score, 5);
  assert.equal(result.result, 'pass');
});

test('D2-4 scores a token table presence as partial, not full', () => {
  const result = scoreTableAndListCoverage(4, 121, 200);
  assert.equal(result.score, 3);
  assert.equal(result.result, 'partial');
});

test('D5-2 passes with LinkedIn plus an external review profile', () => {
  const result = scoreB2bEntitySignals({
    hasLinkedIn: true,
    hasWiki: false,
    hasReviewProfiles: true,
  });
  assert.equal(result.score, 4);
  assert.equal(result.result, 'pass');
});

test('D5-2 is partial when only review profiles are found', () => {
  const result = scoreB2bEntitySignals({
    hasLinkedIn: false,
    hasWiki: false,
    hasReviewProfiles: true,
  });
  assert.equal(result.score, 2);
  assert.equal(result.result, 'partial');
});

test('review profile URLs are reconstructed from DataForSEO breadcrumbs', () => {
  assert.equal(
    reviewProfileUrlFromBreadcrumb('https://clutch.co › profile › twendee', 'clutch.co'),
    'https://clutch.co/profile/twendee'
  );
  assert.equal(
    reviewProfileUrlFromBreadcrumb(
      'https://www.goodfirms.co › company › twendee',
      'goodfirms.co'
    ),
    'https://www.goodfirms.co/company/twendee'
  );
  assert.equal(
    reviewProfileUrlFromBreadcrumb('https://example.com › company › twendee', 'clutch.co'),
    null
  );
});
