import type { AdminEnv } from './types.ts';

export const SESSION_COOKIE_NAME = 'kassist_admin_session';
export const SESSION_MAX_AGE_SECONDS = 43_200; // 12 hours
export const LOGIN_MAX_FAILED_ATTEMPTS = 5;
export const LOGIN_WINDOW_MS = 15 * 60 * 1000; // 15 minutes

const encoder = new TextEncoder();
const decoder = new TextDecoder();

export interface AdminSession {
  username: string;
  issuedAt: number;
  expiresAt: number;
}

export interface ConfigValidationResult {
  ok: boolean;
  missing: string[];
}

export function validateAdminConfig(env: AdminEnv): ConfigValidationResult {
  const missing: string[] = [];

  if (!env.ADMIN_USERNAME?.trim()) {
    missing.push('ADMIN_USERNAME');
  }

  const hasPassword = Boolean(env.ADMIN_PASSWORD && env.ADMIN_PASSWORD.length > 0);
  const rawSha = env.ADMIN_PASSWORD_SHA256?.trim() ?? '';
  const hasValidSha = /^[0-9a-fA-F]{64}$/.test(rawSha);
  if (!hasPassword && !hasValidSha) {
    missing.push('ADMIN_PASSWORD_OR_SHA256');
  }

  if (!env.ADMIN_SESSION_SECRET || env.ADMIN_SESSION_SECRET.length === 0) {
    missing.push('ADMIN_SESSION_SECRET');
  }

  const supabaseUrl = env.SUPABASE_URL?.trim() ?? '';
  let validUrl = false;
  if (supabaseUrl) {
    try {
      const parsed = new URL(supabaseUrl);
      validUrl = parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch {
      validUrl = false;
    }
  }
  if (!validUrl) {
    missing.push('SUPABASE_URL');
  }

  if (!env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    missing.push('SUPABASE_SERVICE_ROLE_KEY');
  }

  return { ok: missing.length === 0, missing };
}

export async function sha256Bytes(value: string): Promise<Uint8Array> {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(value));
  return new Uint8Array(digest);
}

export async function sha256Hex(value: string): Promise<string> {
  const bytes = await sha256Bytes(value);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function hexToBytes(hex: string): Uint8Array | null {
  const normalized = hex.trim();
  if (!/^[0-9a-fA-F]{64}$/.test(normalized)) return null;
  const out = new Uint8Array(32);
  for (let i = 0; i < 32; i += 1) {
    out[i] = Number.parseInt(normalized.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function timingSafeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

export async function verifyCredentials(
  env: AdminEnv,
  username: string,
  password: string,
): Promise<boolean> {
  const expectedUsername = env.ADMIN_USERNAME?.trim();
  if (!expectedUsername) return false;

  const expectedShaBytes = env.ADMIN_PASSWORD_SHA256?.trim()
    ? hexToBytes(env.ADMIN_PASSWORD_SHA256)
    : null;
  const hasPlainPassword = Boolean(env.ADMIN_PASSWORD && env.ADMIN_PASSWORD.length > 0);
  if (!expectedShaBytes && !hasPlainPassword) return false;

  const [expectedUserHash, providedUserHash, providedPassHash, expectedPassHash] = await Promise.all([
    sha256Bytes(expectedUsername),
    sha256Bytes(username),
    sha256Bytes(password),
    expectedShaBytes ? Promise.resolve(expectedShaBytes) : sha256Bytes(env.ADMIN_PASSWORD ?? ''),
  ]);

  const usernameMatches = timingSafeEqualBytes(expectedUserHash, providedUserHash);
  const passwordMatches = timingSafeEqualBytes(expectedPassHash, providedPassHash);
  return usernameMatches && passwordMatches;
}

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlDecode(str: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]+$/.test(str)) return null;
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (str.length % 4)) % 4);
  try {
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
}

async function signPayload(secret: string, payloadB64: string): Promise<Uint8Array> {
  const key = await importHmacKey(secret);
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(payloadB64));
  return new Uint8Array(sig);
}

export async function createSessionToken(
  env: AdminEnv,
  username: string,
  nowMs = Date.now(),
): Promise<{ token: string; session: AdminSession }> {
  const secret = env.ADMIN_SESSION_SECRET;
  if (!secret) {
    throw new Error('ADMIN_SESSION_SECRET is not configured');
  }
  const issuedAt = Math.floor(nowMs / 1000);
  const expiresAt = issuedAt + SESSION_MAX_AGE_SECONDS;
  const payloadBytes = encoder.encode(JSON.stringify({ u: username, iat: issuedAt, exp: expiresAt }));
  const payloadB64 = base64UrlEncode(payloadBytes);
  const sigBytes = await signPayload(secret, payloadB64);
  const sigB64 = base64UrlEncode(sigBytes);
  return {
    token: `${payloadB64}.${sigB64}`,
    session: { username, issuedAt, expiresAt },
  };
}

export async function verifySessionToken(
  env: AdminEnv,
  token: string | null | undefined,
  nowMs = Date.now(),
): Promise<AdminSession | null> {
  const secret = env.ADMIN_SESSION_SECRET;
  const expectedUsername = env.ADMIN_USERNAME?.trim();
  if (!secret || !expectedUsername || !token) return null;

  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return null;

  const providedSig = base64UrlDecode(sigB64);
  if (!providedSig || providedSig.length !== 32) return null;

  const expectedSig = await signPayload(secret, payloadB64);
  if (!timingSafeEqualBytes(expectedSig, providedSig)) return null;

  const payloadBytes = base64UrlDecode(payloadB64);
  if (!payloadBytes) return null;

  try {
    const parsed = JSON.parse(decoder.decode(payloadBytes)) as {
      u?: unknown;
      iat?: unknown;
      exp?: unknown;
    };
    if (
      typeof parsed.u !== 'string' ||
      typeof parsed.iat !== 'number' ||
      typeof parsed.exp !== 'number' ||
      !Number.isFinite(parsed.iat) ||
      !Number.isFinite(parsed.exp)
    ) {
      return null;
    }

    const nowSec = Math.floor(nowMs / 1000);
    if (parsed.exp <= nowSec || parsed.iat > nowSec + 60) {
      return null;
    }

    const [expectedUserHash, tokenUserHash] = await Promise.all([
      sha256Bytes(expectedUsername),
      sha256Bytes(parsed.u),
    ]);
    if (!timingSafeEqualBytes(expectedUserHash, tokenUserHash)) {
      return null;
    }

    return {
      username: parsed.u,
      issuedAt: parsed.iat,
      expiresAt: parsed.exp,
    };
  } catch {
    return null;
  }
}

export function parseCookieHeader(cookieHeader: string | null): Map<string, string> {
  const map = new Map<string, string>();
  if (!cookieHeader) return map;
  for (const part of cookieHeader.split(';')) {
    const eqIndex = part.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = part.slice(0, eqIndex).trim();
    const val = part.slice(eqIndex + 1).trim();
    if (key) map.set(key, val);
  }
  return map;
}

export async function getAuthenticatedSession(
  request: Request,
  env: AdminEnv,
  nowMs = Date.now(),
): Promise<AdminSession | null> {
  const cookies = parseCookieHeader(request.headers.get('Cookie'));
  const token = cookies.get(SESSION_COOKIE_NAME);
  return verifySessionToken(env, token, nowMs);
}

export function isLocalHttpRequest(request: Request): boolean {
  try {
    const url = new URL(request.url);
    return (
      url.protocol === 'http:' &&
      (url.hostname === '127.0.0.1' || url.hostname === 'localhost' || url.hostname === '[::1]')
    );
  } catch {
    return false;
  }
}

export function buildSessionCookie(request: Request, token: string): string {
  const parts = [
    `${SESSION_COOKIE_NAME}=${token}`,
    'HttpOnly',
    'SameSite=Strict',
    'Path=/',
    `Max-Age=${SESSION_MAX_AGE_SECONDS}`,
  ];
  if (!isLocalHttpRequest(request)) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

export function buildClearSessionCookie(request: Request): string {
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'HttpOnly',
    'SameSite=Strict',
    'Path=/',
    'Max-Age=0',
    'Expires=Thu, 01 Jan 1970 00:00:00 GMT',
  ];
  if (!isLocalHttpRequest(request)) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

export function getClientIp(request: Request): string {
  const cfIp = request.headers.get('CF-Connecting-IP')?.trim();
  if (cfIp) return cfIp;
  const xff = request.headers.get('X-Forwarded-For')?.trim();
  if (xff) {
    const first = xff.split(',')[0]?.trim();
    if (first) return first;
  }
  return 'local';
}

export class LoginRateLimiter {
  private readonly attemptsByIp = new Map<string, number[]>();
  private readonly maxAttempts: number;
  private readonly windowMs: number;

  constructor(maxAttempts = LOGIN_MAX_FAILED_ATTEMPTS, windowMs = LOGIN_WINDOW_MS) {
    this.maxAttempts = maxAttempts;
    this.windowMs = windowMs;
  }

  private prune(ip: string, nowMs: number): number[] {
    const cutoff = nowMs - this.windowMs;
    const existing = this.attemptsByIp.get(ip);
    if (!existing) return [];
    const active = existing.filter((ts) => ts > cutoff);
    if (active.length === 0) {
      this.attemptsByIp.delete(ip);
    } else {
      this.attemptsByIp.set(ip, active);
    }
    return active;
  }

  check(ip: string, nowMs = Date.now()): { allowed: true } | { allowed: false; retryAfterSeconds: number } {
    const active = this.prune(ip, nowMs);
    if (active.length >= this.maxAttempts) {
      const oldest = active[0];
      const retryMs = Math.max(1000, oldest + this.windowMs - nowMs);
      return { allowed: false, retryAfterSeconds: Math.ceil(retryMs / 1000) };
    }
    return { allowed: true };
  }

  recordFailure(ip: string, nowMs = Date.now()): number {
    const active = this.prune(ip, nowMs);
    active.push(nowMs);
    this.attemptsByIp.set(ip, active);

    // Opportunistically bound map size under high unique-IP churn
    if (this.attemptsByIp.size > 2000) {
      const cutoff = nowMs - this.windowMs;
      for (const [key, list] of this.attemptsByIp) {
        const filtered = list.filter((ts) => ts > cutoff);
        if (filtered.length === 0) {
          this.attemptsByIp.delete(key);
        } else {
          this.attemptsByIp.set(key, filtered);
        }
      }
    }
    return active.length;
  }

  reset(ip: string): void {
    this.attemptsByIp.delete(ip);
  }
}

export function verifyCsrf(request: Request): boolean {
  const method = request.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return true;
  }

  let requestOrigin: string;
  try {
    requestOrigin = new URL(request.url).origin;
  } catch {
    return false;
  }

  const originHeader = request.headers.get('Origin')?.trim() ?? '';
  if (originHeader && originHeader !== requestOrigin) {
    return false;
  }

  const xRequestedWith = request.headers.get('X-Requested-With')?.trim().toLowerCase() ?? '';
  if (xRequestedWith === 'fetch') {
    return true;
  }

  if (originHeader && originHeader === requestOrigin) {
    return true;
  }

  return false;
}

export function applySecurityHeaders(headers: Headers, options?: { isHtml?: boolean }): Headers {
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('X-Frame-Options', 'DENY');
  headers.set('Referrer-Policy', 'no-referrer');
  headers.set('Cache-Control', 'no-store');
  if (options?.isHtml) {
    headers.set(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' https: data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
    );
  }
  return headers;
}
