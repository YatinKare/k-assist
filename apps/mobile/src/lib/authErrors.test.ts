// @ts-ignore Node's built-in test runner resolves these at runtime.
import test from 'node:test';
// @ts-ignore Node's built-in assertion module resolves these at runtime.
import assert from 'node:assert/strict';
import {
  AuthActionError,
  extractCooldownSeconds,
  formatAuthError,
  isRepeatedSignupResult,
  normalizeEmail,
  normalizeOtpCode,
  validateEmailInput,
  validatePasswordInput,
// @ts-ignore Node 22+ strips TypeScript and requires the explicit extension.
} from './authErrors.ts';

test('normalizes email and OTP input', () => {
  assert.equal(normalizeEmail('  USER@Example.COM '), 'user@example.com');
  assert.equal(normalizeOtpCode('12-3 a4'), '1234');
});

test('validates email and passwords', () => {
  assert.equal(validateEmailInput(''), 'Enter your email address.');
  assert.equal(validateEmailInput('bad'), 'Enter a valid email address.');
  assert.equal(validateEmailInput('a@b.com'), null);
  assert.ok(validatePasswordInput('', 'sign-in'));
  assert.ok(validatePasswordInput('12345', 'recovery'));
  assert.equal(validatePasswordInput('123456', 'sign-up'), null);
});

test('recognizes repeated signup results', () => {
  assert.equal(isRepeatedSignupResult({ identities: [] }, null), true);
  assert.equal(isRepeatedSignupResult({ identities: [{}] }, null), false);
  assert.equal(isRepeatedSignupResult({ identities: [] }, {}), false);
});

test('extracts cooldowns and maps errors without exposing internals', () => {
  assert.equal(extractCooldownSeconds({ code: 'over_email_send_rate_limit', message: 'wait 31 seconds' }, 60), 31);
  assert.equal(extractCooldownSeconds({ status: 429, message: 'Rate limit' }, 60), 60);
  assert.equal(extractCooldownSeconds({ code: 'bad', message: 'no' }), null);
  assert.match(formatAuthError({ code: 'same_password', message: 'sensitive token' }, 'reset-password'), /haven’t used before/);
  const actionError = new AuthActionError('safe', { code: 'rate', retryAfterSeconds: 9 });
  assert.equal(actionError.retryAfterSeconds, 9);
});
