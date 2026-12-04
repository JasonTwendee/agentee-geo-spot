import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFallbackSiteIdentity,
  deriveAliasesFromBrand,
  deriveBrandFromUrl,
  detectMarketFromText,
  sanitizeOwnedProductNames,
} from './siteIdentity';

test('derives a readable brand from the domain when no title is available', () => {
  assert.equal(deriveBrandFromUrl('https://www.twendeesoft.com'), 'Twendeesoft');
  assert.equal(deriveBrandFromUrl('https://example.org/path'), 'Example');
});

test('derives aliases from brand, domain and legal suffix', () => {
  const aliases = deriveAliasesFromBrand('Twendee Software', 'https://twendeesoft.com');
  assert.ok(aliases.includes('Twendee'));
  assert.ok(aliases.includes('Twendeesoft'));
  assert.ok(!aliases.includes('Twendee Software'));
});

test('detects Vietnamese and English markets', () => {
  assert.equal(
    detectMarketFromText('Chúng tôi cung cấp dịch vụ phát triển phần mềm.', 'https://twendee.vn'),
    'Việt Nam – Tiếng Việt'
  );
  assert.equal(
    detectMarketFromText('We build software for global teams.', 'https://example.com'),
    'Global – English'
  );
});

test('prefers the site title over the domain for brand detection', () => {
  const identity = buildFallbackSiteIdentity({
    websiteUrl: 'https://twendeesoft.com',
    siteContext: 'Title: Twendee Software | Phát triển phần mềm\nMeta: Dịch vụ AI',
    titles: ['Twendee Software | Phát triển phần mềm'],
  });
  assert.equal(identity.brand_name, 'Twendee Software');
  assert.ok(identity.brand_aliases.includes('Twendee'));
  assert.equal(identity.market, 'Việt Nam – Tiếng Việt');
  assert.equal(identity.source, 'heuristic');
});

test('keeps product proper names and drops service categories from owned products', () => {
  assert.deepEqual(
    sanitizeOwnedProductNames([
      'Agentee',
      'AI Agent solutions',
      'ERP systems',
      'Custom software development',
      'Automation workflows',
      'Twendee Cloud',
      'AI Sales Agent',
      'AI Marketing Agent',
      'AI Operations Agent',
      'AI Executive Assistant',
    ]),
    ['Agentee', 'Twendee Cloud']
  );
});
