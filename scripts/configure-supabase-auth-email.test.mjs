import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSmtpPayload,
  buildTemplatePayload,
  loadAuthEmailTemplates,
  redactPayload,
  summarizeAuthEmailStatus,
} from './configure-supabase-auth-email.mjs';

const templates = loadAuthEmailTemplates();

test('loads OTP templates with token and without localhost links', () => {
  assert.match(templates.confirmation, /\{\{ \.Token \}\}/);
  assert.match(templates.recovery, /\{\{ \.Token \}\}/);
  assert.doesNotMatch(templates.confirmation, /localhost:3000/i);
  assert.doesNotMatch(templates.recovery, /localhost:3000/i);
  const payload = buildTemplatePayload(templates);
  assert.equal(payload.mailer_otp_length, 6);
  assert.equal(payload.mailer_templates_confirmation_content, templates.confirmation);
});

test('builds SMTP payload from validated sender settings', () => {
  const payload = buildSmtpPayload({
    RESEND_API_KEY: 'secret-test-value',
    AUTH_SMTP_ADMIN_EMAIL: 'auth@example.test',
    AUTH_SMTP_VERIFIED_DOMAIN: 'example.test',
  });
  assert.equal(payload.smtp_host, 'smtp.resend.com');
  assert.equal(payload.smtp_port, '465');
  assert.equal(payload.smtp_admin_email, 'auth@example.test');
  assert.equal(payload.smtp_pass, 'secret-test-value');
  assert.equal(payload.rate_limit_email_sent, 30);
});

test('rejects sandbox sender unless explicitly enabled', () => {
  const env = { RESEND_API_KEY: 'secret-test-value', AUTH_SMTP_ADMIN_EMAIL: 'onboarding@resend.dev' };
  assert.throws(() => buildSmtpPayload(env), /cannot deliver to external users/);
  assert.equal(buildSmtpPayload(env, { allowSandbox: true }).smtp_admin_email, 'onboarding@resend.dev');
});

test('redacts secrets from payloads', () => {
  assert.deepEqual(redactPayload({ smtp_pass: 'private', smtp_user: 'resend', apiKey: 'hidden' }), {
    smtp_pass: '[REDACTED]', smtp_user: 'resend', apiKey: '[REDACTED]',
  });
});

test('drift summary identifies missing SMTP, low limits, wrong OTP and link-only templates', () => {
  const summary = summarizeAuthEmailStatus({
    smtp_host: null, smtp_port: null, smtp_user: null, smtp_pass: null, smtp_admin_email: null,
    rate_limit_email_sent: 2, mailer_otp_length: 8,
    mailer_templates_confirmation_content: '<a href="http://localhost:3000">Confirm</a>',
    mailer_templates_recovery_content: '<a href="http://localhost:3000">Recover</a>',
  });
  assert.equal(summary.smtp_configured, false);
  assert.equal(summary.confirmation_has_token, false);
  assert.equal(summary.confirmation_has_localhost, true);
  assert.ok(summary.missing.includes('custom SMTP configuration'));
  assert.ok(summary.missing.includes('rate_limit_email_sent >= 30'));
  assert.ok(summary.missing.includes('mailer_otp_length = 6'));
  assert.ok(summary.missing.includes('confirmation template {{ .Token }}'));
  assert.ok(summary.missing.includes('recovery template {{ .Token }}'));
});
