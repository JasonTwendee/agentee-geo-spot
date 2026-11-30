import assert from 'node:assert/strict';
import test from 'node:test';
import { auditOrgId, canAccessAudit } from './tenancy.ts';

test('legacy audits without org_id fall back to the default org', () => {
  const previous = process.env.DEFAULT_ORG_ID;
  delete process.env.DEFAULT_ORG_ID;
  try {
    assert.equal(auditOrgId({}), 'twendee');
  } finally {
    if (previous === undefined) delete process.env.DEFAULT_ORG_ID;
    else process.env.DEFAULT_ORG_ID = previous;
  }
});

test('audit access is scoped to the active organization', () => {
  assert.equal(canAccessAudit({ org_id: 'twendee' }, 'twendee'), true);
  assert.equal(canAccessAudit({ org_id: 'twendee' }, 'acme'), false);
  assert.equal(canAccessAudit({ org_id: 'acme' }, 'twendee'), false);
  assert.equal(canAccessAudit(null, 'twendee'), false);
  assert.equal(canAccessAudit({ org_id: 'twendee' }, null), false);
});
