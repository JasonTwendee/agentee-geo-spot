import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { OrgStore } from './orgStore.ts';

function makeStore() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'geospot-org-'));
  return {
    dir,
    store: new OrgStore(path.join(dir, 'orgs.json')),
  };
}

test('creates organizations with normalized unique slugs', () => {
  const { dir, store } = makeStore();
  try {
    const first = store.createOrganization({ name: 'Acme Corp' });
    const second = store.createOrganization({ name: 'Acme Corp' });
    assert.equal(first.slug, 'acme-corp');
    assert.equal(second.slug, 'acme-corp-2');
    assert.equal(store.getOrganization('acme-corp')?.name, 'Acme Corp');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('adds members with case-insensitive email and rejects cross-org reuse', () => {
  const { dir, store } = makeStore();
  try {
    const acme = store.createOrganization({ name: 'Acme' });
    const twendee = store.createOrganization({ name: 'Twendee Two' });
    const member = store.addMember({
      org_id: acme.id,
      email: 'Admin@Acme.Example',
      name: 'Acme Admin',
      role: 'org_admin',
    });
    assert.equal(member.email, 'admin@acme.example');
    assert.equal(store.findMemberByEmail('ADMIN@ACME.EXAMPLE')?.id, member.id);
    assert.throws(
      () =>
        store.addMember({
          org_id: twendee.id,
          email: 'admin@acme.example',
          name: 'Duplicate',
          role: 'org_member',
        }),
      /đã thuộc một tổ chức khác/
    );
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('binds Keycloak sub on first login and refuses disabled members', () => {
  const { dir, store } = makeStore();
  try {
    const org = store.createOrganization({ name: 'Bound Org' });
    const member = store.addMember({
      org_id: org.id,
      email: 'user@bound.example',
      name: 'Bound User',
      role: 'org_member',
    });
    const bound = store.ensureMemberForUser({
      sub: 'kc-sub-1',
      email: 'user@bound.example',
      name: 'Bound User',
      defaultOrgId: org.id,
      role: 'org_member',
    });
    assert.equal(bound.id, member.id);
    assert.equal(bound.keycloak_sub, 'kc-sub-1');
    assert.equal(store.findMemberBySub('kc-sub-1')?.id, member.id);

    store.updateMember(member.id, { status: 'disabled' });
    assert.throws(
      () =>
        store.ensureMemberForUser({
          sub: 'kc-sub-1',
          email: 'user@bound.example',
          name: 'Bound User',
          defaultOrgId: org.id,
          role: 'org_member',
        }),
      /vô hiệu hóa/
    );
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
