import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cleanCitationUrl,
  extractMetaRefreshOrGoogleRedirect,
  isCitationHttpStatusAlive,
  isRedirectWrapperUrl,
  resolveAndVerifyCitations,
} from './citationResolver.ts';

test('identifies redirect wrappers and strips tracking parameters', () => {
  assert.equal(
    isRedirectWrapperUrl('https://vertexaisearch.cloud.google.com/grounding-api-redirect/abc123'),
    true
  );
  assert.equal(isRedirectWrapperUrl('https://twendeesoft.com/services'), false);

  assert.equal(
    cleanCitationUrl('https://twendeesoft.com/services?utm_source=openai&ref=123'),
    'https://twendeesoft.com/services?ref=123'
  );
});

test('isCitationHttpStatusAlive handles 2xx/3xx/403/429 vs 404/500/0 accurately', () => {
  assert.equal(isCitationHttpStatusAlive(200), true);
  assert.equal(isCitationHttpStatusAlive(301), true);
  assert.equal(isCitationHttpStatusAlive(403), true);
  assert.equal(isCitationHttpStatusAlive(429), true);
  assert.equal(isCitationHttpStatusAlive(404), false);
  assert.equal(isCitationHttpStatusAlive(410), false);
  assert.equal(isCitationHttpStatusAlive(502), false);
  assert.equal(isCitationHttpStatusAlive(0), false);
});

test('extractMetaRefreshOrGoogleRedirect parses HTML redirect fallback', () => {
  const url = extractMetaRefreshOrGoogleRedirect(
    '<html><head><meta http-equiv="refresh" content="0;url=https://twendeesoft.com/about"></head></html>',
    'https://vertexaisearch.cloud.google.com/grounding-api-redirect/xyz'
  );
  assert.equal(url, 'https://twendeesoft.com/about');
});

test('resolveAndVerifyCitations unwraps redirects, detects brand domain, and sorts alive first', async () => {
  const resolved = await resolveAndVerifyCitations(
    [
      { url: 'https://broken.example.com/old-page', title: 'Old Page' },
      {
        url: 'https://vertexaisearch.cloud.google.com/grounding-api-redirect/token123',
        title: 'Twendee Software',
      },
      {
        url: 'https://twendeesoft.com/services?utm_source=openai',
        title: 'Twendee Services',
      },
    ],
    'https://twendeesoft.com',
    {
      probeFn: async (url) => {
        if (url.includes('broken.example.com')) {
          return { finalUrl: url, httpStatus: 404 };
        }
        if (url.includes('vertexaisearch.cloud.google.com')) {
          return { finalUrl: 'https://twendeesoft.com/', httpStatus: 200 };
        }
        return { finalUrl: url, httpStatus: 200 };
      },
    }
  );

  assert.equal(resolved.length, 3);
  // Alive items sorted first
  assert.equal(resolved[0].url, 'https://twendeesoft.com/');
  assert.equal(resolved[0].is_brand_domain, true);
  assert.equal(resolved[0].is_alive, true);
  assert.equal(
    resolved[0].original_url,
    'https://vertexaisearch.cloud.google.com/grounding-api-redirect/token123'
  );

  assert.equal(resolved[1].url, 'https://twendeesoft.com/services');
  assert.equal(resolved[1].is_alive, true);

  assert.equal(resolved[2].url, 'https://broken.example.com/old-page');
  assert.equal(resolved[2].http_status, 404);
  assert.equal(resolved[2].is_alive, false);
});
