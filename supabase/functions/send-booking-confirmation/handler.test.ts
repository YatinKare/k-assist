import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CORS_HEADERS,
  DEFAULT_FROM_EMAIL,
  handleSendBookingConfirmation,
  sendEmailViaResend,
  type HandlerDeps,
  type SendEmailPayload,
} from './handler.ts';
import type { BookingConfirmationEmailData } from './template.ts';

const SAMPLE_BOOKING: BookingConfirmationEmailData = {
  referenceCode: 'KA-123456',
  serviceName: 'Bank Account Setup',
  helperName: 'Sarah Kim',
  helperArea: 'Seomyeon, Busan',
  scheduledStart: '2026-12-15T05:00:00Z',
  scheduledEnd: '2026-12-15T06:00:00Z',
  meetingMode: 'in_person',
  meetingLocation: 'Seomyeon Station Exit 7',
  seekerNotes: 'Need help opening a KB account.',
  quotedPriceKrw: 50000,
};

function assertCorsHeaders(response: Response) {
  for (const [key, expected] of Object.entries(CORS_HEADERS)) {
    assert.equal(response.headers.get(key), expected, `Expected CORS header ${key}`);
  }
}

function createDeps(overrides: Partial<HandlerDeps> = {}): HandlerDeps {
  return {
    getUser: async () => ({
      user: { id: 'user-1', email: 'seeker@example.com', isAnonymous: false },
      error: null,
    }),
    getBooking: async () => SAMPLE_BOOKING,
    resendApiKey: 're_test_key_123',
    sendEmail: async () => ({ ok: true, messageId: 'email_123' }),
    ...overrides,
  };
}

function makePostRequest(
  body: unknown,
  headers: Record<string, string> = { authorization: 'Bearer valid-jwt-token' },
): Request {
  return new Request('https://example.supabase.co/functions/v1/send-booking-confirmation', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...headers,
    },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

describe('handleSendBookingConfirmation', () => {
  it('handles CORS preflight OPTIONS requests with 204', async () => {
    const req = new Request('https://example.supabase.co/functions/v1/send-booking-confirmation', {
      method: 'OPTIONS',
    });
    const res = await handleSendBookingConfirmation(req, createDeps());

    assert.equal(res.status, 204);
    assertCorsHeaders(res);
  });

  it('returns 405 for non-POST methods', async () => {
    const req = new Request('https://example.supabase.co/functions/v1/send-booking-confirmation', {
      method: 'GET',
    });
    const res = await handleSendBookingConfirmation(req, createDeps());

    assert.equal(res.status, 405);
    assertCorsHeaders(res);
    assert.deepEqual(await res.json(), { error: 'Method not allowed' });
  });

  it('returns 401 when Authorization header is missing or not Bearer', async () => {
    const missingAuthReq = makePostRequest({ bookingId: 'b-1' }, {});
    const missingAuthRes = await handleSendBookingConfirmation(missingAuthReq, createDeps());
    assert.equal(missingAuthRes.status, 401);
    assertCorsHeaders(missingAuthRes);
    assert.deepEqual(await missingAuthRes.json(), { error: 'Missing authorization' });

    const nonBearerReq = makePostRequest(
      { bookingId: 'b-1' },
      { authorization: 'Basic abc123' },
    );
    const nonBearerRes = await handleSendBookingConfirmation(nonBearerReq, createDeps());
    assert.equal(nonBearerRes.status, 401);
    assertCorsHeaders(nonBearerRes);
    assert.deepEqual(await nonBearerRes.json(), { error: 'Missing authorization' });
  });

  it('returns 401 when user verification fails', async () => {
    const req = makePostRequest({ bookingId: 'b-1' });
    const res = await handleSendBookingConfirmation(
      req,
      createDeps({
        getUser: async () => ({ user: null, error: 'Invalid JWT' }),
      }),
    );

    assert.equal(res.status, 401);
    assertCorsHeaders(res);
    assert.deepEqual(await res.json(), { error: 'Unauthorized' });
  });

  it('returns 200 skipped for anonymous or email-less users', async () => {
    const anonRes = await handleSendBookingConfirmation(
      makePostRequest({ bookingId: 'b-1' }),
      createDeps({
        getUser: async () => ({
          user: { id: 'anon-1', email: 'anon@example.com', isAnonymous: true },
          error: null,
        }),
      }),
    );
    assert.equal(anonRes.status, 200);
    assertCorsHeaders(anonRes);
    assert.deepEqual(await anonRes.json(), {
      status: 'skipped',
      reason: 'guest_or_no_email',
    });

    const noEmailRes = await handleSendBookingConfirmation(
      makePostRequest({ bookingId: 'b-1' }),
      createDeps({
        getUser: async () => ({
          user: { id: 'user-2', email: '   ', isAnonymous: false },
          error: null,
        }),
      }),
    );
    assert.equal(noEmailRes.status, 200);
    assertCorsHeaders(noEmailRes);
    assert.deepEqual(await noEmailRes.json(), {
      status: 'skipped',
      reason: 'guest_or_no_email',
    });
  });

  it('returns 400 for invalid JSON or missing/empty bookingId', async () => {
    const invalidJsonRes = await handleSendBookingConfirmation(
      makePostRequest('{not-json'),
      createDeps(),
    );
    assert.equal(invalidJsonRes.status, 400);
    assertCorsHeaders(invalidJsonRes);
    assert.deepEqual(await invalidJsonRes.json(), { error: 'bookingId is required' });

    const missingIdRes = await handleSendBookingConfirmation(
      makePostRequest({}),
      createDeps(),
    );
    assert.equal(missingIdRes.status, 400);
    assertCorsHeaders(missingIdRes);
    assert.deepEqual(await missingIdRes.json(), { error: 'bookingId is required' });

    const blankIdRes = await handleSendBookingConfirmation(
      makePostRequest({ bookingId: '   ' }),
      createDeps(),
    );
    assert.equal(blankIdRes.status, 400);
    assertCorsHeaders(blankIdRes);
    assert.deepEqual(await blankIdRes.json(), { error: 'bookingId is required' });
  });

  it('returns 404 when booking is not found for the caller', async () => {
    let receivedBookingId = '';
    let receivedAuth = '';
    const res = await handleSendBookingConfirmation(
      makePostRequest({ bookingId: '  booking-404  ' }),
      createDeps({
        getBooking: async (bookingId, authorization) => {
          receivedBookingId = bookingId;
          receivedAuth = authorization;
          return null;
        },
      }),
    );

    assert.equal(res.status, 404);
    assertCorsHeaders(res);
    assert.equal(receivedBookingId, 'booking-404');
    assert.equal(receivedAuth, 'Bearer valid-jwt-token');
    assert.deepEqual(await res.json(), { error: 'Booking not found' });
  });

  it('returns 200 skipped when RESEND_API_KEY is missing or blank', async () => {
    let sendCalled = false;
    const res = await handleSendBookingConfirmation(
      makePostRequest({ bookingId: 'b-1' }),
      createDeps({
        resendApiKey: '   ',
        sendEmail: async () => {
          sendCalled = true;
          return { ok: true, messageId: 'should-not-run' };
        },
      }),
    );

    assert.equal(res.status, 200);
    assertCorsHeaders(res);
    assert.equal(sendCalled, false);
    assert.deepEqual(await res.json(), {
      status: 'skipped',
      reason: 'provider_not_configured',
      email: 'seeker@example.com',
    });
  });

  it('returns 200 sent and sends the expected email payload when provider succeeds', async () => {
    let capturedPayload: SendEmailPayload | null = null;
    let capturedApiKey = '';

    const res = await handleSendBookingConfirmation(
      makePostRequest({ bookingId: 'b-1' }),
      createDeps({
        resendApiKey: '  re_live_secret  ',
        sendEmail: async (payload, apiKey) => {
          capturedPayload = payload;
          capturedApiKey = apiKey;
          return { ok: true, messageId: 're_msg_999' };
        },
      }),
    );

    assert.equal(res.status, 200);
    assertCorsHeaders(res);
    assert.deepEqual(await res.json(), {
      status: 'sent',
      email: 'seeker@example.com',
      messageId: 're_msg_999',
    });

    assert.equal(capturedApiKey, 're_live_secret');
    assert.ok(capturedPayload !== null);
    assert.equal(capturedPayload.from, DEFAULT_FROM_EMAIL);
    assert.deepEqual(capturedPayload.to, ['seeker@example.com']);
    assert.match(capturedPayload.subject, /KA-123456/);
    assert.match(capturedPayload.text, /Bank Account Setup/);
    assert.match(capturedPayload.html, /Seomyeon Station Exit 7/);
  });

  it('returns 502 when provider fails or throws', async () => {
    const failedRes = await handleSendBookingConfirmation(
      makePostRequest({ bookingId: 'b-1' }),
      createDeps({
        sendEmail: async () => ({ ok: false, status: 500, error: 'Resend outage' }),
      }),
    );

    assert.equal(failedRes.status, 502);
    assertCorsHeaders(failedRes);
    assert.deepEqual(await failedRes.json(), {
      status: 'failed',
      reason: 'provider_error',
      email: 'seeker@example.com',
    });

    const threwRes = await handleSendBookingConfirmation(
      makePostRequest({ bookingId: 'b-1' }),
      createDeps({
        sendEmail: async () => {
          throw new Error('ECONNRESET');
        },
      }),
    );

    assert.equal(threwRes.status, 502);
    assertCorsHeaders(threwRes);
    assert.deepEqual(await threwRes.json(), {
      status: 'failed',
      reason: 'provider_error',
      email: 'seeker@example.com',
    });
  });
});

describe('sendEmailViaResend', () => {
  it('posts expected JSON payload and Bearer token to Resend API', async () => {
    let calledUrl = '';
    let calledInit: RequestInit | undefined;

    const mockFetch: typeof fetch = async (input, init) => {
      calledUrl = String(input);
      calledInit = init;
      return new Response(JSON.stringify({ id: 'resend_id_42' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    };

    const payload: SendEmailPayload = {
      from: DEFAULT_FROM_EMAIL,
      to: ['seeker@example.com'],
      subject: 'K-Assist booking confirmation (KA-123456)',
      html: '<p>Confirmed</p>',
      text: 'Confirmed',
    };

    const result = await sendEmailViaResend(payload, 're_key_abc', mockFetch);

    assert.deepEqual(result, { ok: true, messageId: 'resend_id_42' });
    assert.equal(calledUrl, 'https://api.resend.com/emails');
    assert.equal(calledInit?.method, 'POST');
    assert.deepEqual(calledInit?.headers, {
      Authorization: 'Bearer re_key_abc',
      'Content-Type': 'application/json',
    });
    assert.deepEqual(JSON.parse(String(calledInit?.body)), payload);
  });

  it('returns ok: false on non-2xx responses and network errors', async () => {
    const errorFetch: typeof fetch = async () =>
      new Response(JSON.stringify({ message: 'Invalid API key' }), { status: 403 });

    const payload: SendEmailPayload = {
      from: DEFAULT_FROM_EMAIL,
      to: ['seeker@example.com'],
      subject: 'Test',
      html: '<p>Test</p>',
      text: 'Test',
    };

    const errResult = await sendEmailViaResend(payload, 'bad_key', errorFetch);
    assert.equal(errResult.ok, false);
    if (!errResult.ok) {
      assert.equal(errResult.status, 403);
    }

    const networkFetch: typeof fetch = async () => {
      throw new TypeError('fetch failed');
    };
    const netResult = await sendEmailViaResend(payload, 'bad_key', networkFetch);
    assert.equal(netResult.ok, false);
    if (!netResult.ok) {
      assert.match(netResult.error ?? '', /fetch failed/);
    }
  });
});
