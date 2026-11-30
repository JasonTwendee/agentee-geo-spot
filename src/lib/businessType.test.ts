import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  getBusinessTypeGuidance,
  inferBusinessType,
  isLocalBusinessType,
  normalizeBusinessType,
} from './businessType';

test('infers local service from salon content', () => {
  assert.equal(
    inferBusinessType({
      text: 'Lisa Nguyen Beauty is a nail salon offering manicure, pedicure and spa treatments in Skudai',
    }),
    'local_service'
  );
});

test('keeps B2B software when healthcare clients are mentioned', () => {
  assert.equal(
    inferBusinessType({
      text: 'Twendee is a software outsourcing company building ERP and AI solutions for healthcare and retail clients',
    }),
    'b2b_software'
  );
});

test('normalizes unknown business types', () => {
  assert.equal(normalizeBusinessType('unknown'), 'other');
  assert.equal(normalizeBusinessType('local_service'), 'local_service');
});

test('local guidance uses local platforms and avoids LinkedIn', () => {
  const guidance = getBusinessTypeGuidance('local_service');
  assert.match(guidance.thirdPartyPlatforms, /Google Business Profile/);
  assert.match(guidance.avoid, /LinkedIn/);
  assert.equal(isLocalBusinessType('local_service'), true);
  assert.equal(isLocalBusinessType('b2b_software'), false);
});
