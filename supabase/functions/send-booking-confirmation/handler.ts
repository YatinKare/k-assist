import {
  buildBookingConfirmationEmail,
  type BookingConfirmationEmailData,
} from './template.ts';

export const DEFAULT_FROM_EMAIL = 'K-Assist <reservations@k-assist.app>';

export const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export type AuthenticatedUser = {
  id: string;
  email?: string | null;
  isAnonymous?: boolean;
};

export type SendEmailPayload = {
  from: string;
  to: string[];
  subject: string;
  html: string;
  text: string;
};

export type SendEmailResult =
  | { ok: true; messageId?: string }
  | { ok: false; status?: number; error?: string };

export type HandlerDeps = {
  getUser: (
    authorization: string,
  ) => Promise<{ user: AuthenticatedUser | null; error?: string | null }>;
  getBooking: (
    bookingId: string,
    authorization: string,
  ) => Promise<BookingConfirmationEmailData | null>;
  resendApiKey?: string | null;
  fromEmail?: string | null;
  sendEmail?: (payload: SendEmailPayload, apiKey: string) => Promise<SendEmailResult>;
};

function jsonResponse(body: Record<string, unknown>, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json',
    },
  });
}

export async function sendEmailViaResend(
  payload: SendEmailPayload,
  apiKey: string,
  fetchImpl: typeof fetch = fetch,
): Promise<SendEmailResult> {
  try {
    const response = await fetchImpl('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: payload.from,
        to: payload.to,
        subject: payload.subject,
        html: payload.html,
        text: payload.text,
      }),
    });

    if (!response.ok) {
      let errorText = `Resend API responded with status ${response.status}`;
      try {
        const text = await response.text();
        if (text) {
          errorText = text;
        }
      } catch {
        // Ignore response body read errors
      }
      return { ok: false, status: response.status, error: errorText };
    }

    let messageId: string | undefined;
    try {
      const data = (await response.json()) as { id?: unknown } | null;
      if (data && typeof data.id === 'string' && data.id.length > 0) {
        messageId = data.id;
      }
    } catch {
      // Ignore JSON parse errors on 2xx response
    }

    return { ok: true, messageId };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Network error sending email',
    };
  }
}

export async function handleSendBookingConfirmation(
  request: Request,
  deps: HandlerDeps,
): Promise<Response> {
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  if (request.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  const rawAuthorization = request.headers.get('authorization')?.trim() ?? '';
  if (!/^Bearer\s+\S+/i.test(rawAuthorization)) {
    return jsonResponse({ error: 'Missing authorization' }, 401);
  }

  let authResult: { user: AuthenticatedUser | null; error?: string | null };
  try {
    authResult = await deps.getUser(rawAuthorization);
  } catch {
    return jsonResponse({ error: 'Unauthorized' }, 401);
  }

  if (authResult.error || !authResult.user) {
    return jsonResponse({ error: 'Unauthorized' }, 401);
  }

  const email = authResult.user.email?.trim() ?? '';
  if (authResult.user.isAnonymous || !email) {
    return jsonResponse({ status: 'skipped', reason: 'guest_or_no_email' }, 200);
  }

  let bookingId = '';
  try {
    const body = (await request.json()) as { bookingId?: unknown } | null;
    if (body && typeof body === 'object' && typeof body.bookingId === 'string') {
      bookingId = body.bookingId.trim();
    }
  } catch {
    return jsonResponse({ error: 'bookingId is required' }, 400);
  }

  if (!bookingId) {
    return jsonResponse({ error: 'bookingId is required' }, 400);
  }

  const booking = await deps.getBooking(bookingId, rawAuthorization);
  if (!booking) {
    return jsonResponse({ error: 'Booking not found' }, 404);
  }

  const rendered = buildBookingConfirmationEmail(booking);

  const resendApiKey = deps.resendApiKey?.trim() ?? '';
  if (!resendApiKey) {
    return jsonResponse(
      { status: 'skipped', reason: 'provider_not_configured', email },
      200,
    );
  }

  const from = deps.fromEmail?.trim() || DEFAULT_FROM_EMAIL;
  const sendEmail = deps.sendEmail ?? sendEmailViaResend;

  let sendResult: SendEmailResult;
  try {
    sendResult = await sendEmail(
      {
        from,
        to: [email],
        subject: rendered.subject,
        html: rendered.html,
        text: rendered.text,
      },
      resendApiKey,
    );
  } catch {
    return jsonResponse(
      { status: 'failed', reason: 'provider_error', email },
      502,
    );
  }

  if (!sendResult.ok) {
    return jsonResponse(
      { status: 'failed', reason: 'provider_error', email },
      502,
    );
  }

  return jsonResponse(
    { status: 'sent', email, messageId: sendResult.messageId ?? null },
    200,
  );
}
