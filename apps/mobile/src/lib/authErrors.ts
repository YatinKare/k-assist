export const DEFAULT_RESEND_COOLDOWN_SECONDS = 60;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function normalizeOtpCode(code: string): string {
  return code.replace(/\D/g, '');
}

export function validateEmailInput(email: string): string | null {
  const normalized = normalizeEmail(email);
  if (!normalized) return 'Enter your email address.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) return 'Enter a valid email address.';
  return null;
}

export function validatePasswordInput(password: string, mode: 'sign-in' | 'sign-up' | 'recovery'): string | null {
  if (!password) return 'Enter your password.';
  if (mode !== 'sign-in' && password.length < 6) return 'Use a password with at least 6 characters.';
  return null;
}

export function isRepeatedSignupResult(
  user: { identities?: unknown[] | null } | null | undefined,
  session: unknown,
): boolean {
  return !session && !!user && Array.isArray(user.identities) && user.identities.length === 0;
}

type ErrorShape = { code?: unknown; status?: unknown; message?: unknown; details?: unknown };

function errorParts(error: unknown): { code: string; message: string; status: number | null } {
  if (!error || typeof error !== 'object') return { code: '', message: String(error ?? ''), status: null };
  const value = error as ErrorShape;
  return {
    code: typeof value.code === 'string' ? value.code.toLowerCase() : '',
    message: typeof value.message === 'string' ? value.message : '',
    status: typeof value.status === 'number' ? value.status : null,
  };
}

export function extractCooldownSeconds(error: unknown, fallbackSeconds?: number): number | null {
  const { code, message, status } = errorParts(error);
  if (!['over_email_send_rate_limit', 'over_request_rate_limit'].includes(code)
    && status !== 429 && !/rate limit/i.test(message)
    && !/For security purposes, you can only request this after \d+ seconds/i.test(message)) return null;
  const match = message.match(/For security purposes, you can only request this after (\d+) seconds/i)
    ?? message.match(/(\d+)\s*seconds?/i);
  const seconds = match ? Number(match[1]) : fallbackSeconds;
  return seconds !== undefined && Number.isFinite(seconds) ? Math.max(1, seconds) : null;
}

export class AuthActionError extends Error {
  code?: string;
  retryAfterSeconds?: number;

  constructor(message: string, options: { code?: string; retryAfterSeconds?: number } = {}) {
    super(message);
    this.name = 'AuthActionError';
    this.code = options.code;
    this.retryAfterSeconds = options.retryAfterSeconds;
  }
}

export function formatAuthError(
  error: unknown,
  context: 'sign-in' | 'sign-up' | 'verify-email' | 'resend-code' | 'request-recovery' | 'reset-password' | 'sign-out',
): string {
  const { code, message } = errorParts(error);
  const lower = message.toLowerCase();
  if (code === 'invalid_credentials' || lower.includes('invalid login credentials')) return 'Email or password is incorrect.';
  if (code === 'email_not_confirmed') return 'Your email isn’t verified yet. Enter your verification code or tap Resend code to get a new one.';
  if (code === 'otp_expired' || lower.includes('token has expired') || lower.includes('invalid token')) return 'This code is invalid or has expired. Check the code or request a new one.';
  if (code === 'over_email_send_rate_limit' || code === 'over_request_rate_limit' || /rate limit/i.test(message)) return 'Too many requests. Please wait a little while and try again.';
  if (code === 'weak_password') return 'Choose a stronger password with at least 6 characters.';
  if (code === 'same_password') return 'Choose a password you haven’t used before.';
  if (code === 'email_address_invalid' || code === 'invalid_email') return 'Enter a valid email address.';
  if (code === 'signup_disabled') return 'New account sign-up is temporarily unavailable.';
  if (code === 'user_already_exists') return 'An account with this email may already exist. Sign in or reset your password.';
  if (/network|fetch failed|failed to fetch|offline/i.test(lower)) return 'Unable to connect. Check your internet connection and try again.';
  if (context === 'verify-email') return 'Couldn’t verify the code. Please try again.';
  if (context === 'resend-code') return 'Couldn’t resend the code. Please try again.';
  if (context === 'request-recovery') return 'Couldn’t send a reset code. Please try again.';
  if (context === 'reset-password') return 'Couldn’t reset your password. Please try again.';
  if (context === 'sign-out') return 'Couldn’t sign out. Please try again.';
  if (context === 'sign-up') return 'Couldn’t create your account. Please try again.';
  return 'Couldn’t sign in. Please try again.';
}

export function toAuthActionError(error: unknown, context: Parameters<typeof formatAuthError>[1]): AuthActionError {
  const { code } = errorParts(error);
  return new AuthActionError(formatAuthError(error, context), {
    code: code || undefined,
    retryAfterSeconds: extractCooldownSeconds(error, DEFAULT_RESEND_COOLDOWN_SECONDS) ?? undefined,
  });
}
