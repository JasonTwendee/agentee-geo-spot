import test from 'node:test';
import assert from 'node:assert/strict';
import { isBlockedIp, validatePublicUrl } from './urlSecurity';

test('isBlockedIp identifies loopback, private, and link-local addresses', () => {
  assert.equal(isBlockedIp('127.0.0.1'), true);
  assert.equal(isBlockedIp('10.0.0.5'), true);
  assert.equal(isBlockedIp('172.16.0.1'), true);
  assert.equal(isBlockedIp('192.168.1.10'), true);
  assert.equal(isBlockedIp('169.254.169.254'), true);
  assert.equal(isBlockedIp('::1'), true);
  assert.equal(isBlockedIp('8.8.8.8'), false);
});

test('validatePublicUrl rejects localhost, private IPs, and non-http schemes', async () => {
  await assert.rejects(() => validatePublicUrl('http://localhost:3000'), /nội bộ/i);
  await assert.rejects(() => validatePublicUrl('http://127.0.0.1/admin'), /nội bộ/i);
  await assert.rejects(() => validatePublicUrl('http://169.254.169.254/latest/meta-data/'), /nội bộ/i);
  await assert.rejects(() => validatePublicUrl('file:///etc/passwd'), /HTTP hoặc HTTPS/i);
  await assert.rejects(() => validatePublicUrl('https://user:pass@example.com'), /thông tin đăng nhập/i);
});
