import {
  applySecurityHeaders,
  buildClearSessionCookie,
  buildSessionCookie,
  createSessionToken,
  getAuthenticatedSession,
  getClientIp,
  LoginRateLimiter,
  validateAdminConfig,
  verifyCredentials,
  verifyCsrf,
} from './auth.ts';
import {
  createSupabaseAdminClient,
  SupabaseHttpError,
  type SupabaseAdminClient,
} from './supabaseAdmin.ts';
import type {
  AdminEnv,
  ApplicationStatus,
  AssistantApplicationRow,
  AssistantChangeRequestRow,
  AssistantPrivateDetailsRow,
  AssistantStatus,
  BookingRow,
  BookingStatus,
  ChangeRequestStatus,
  HelperServiceRow,
  MeetingMode,
  PaymentStatus,
  PayoutStatus,
  PlatformSettingsRow,
  ProfileRow,
  RefundStatus,
  SelectedServiceItem,
  ServiceRow,
} from './types.ts';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PRIVATE_AVATAR_BUCKET = 'assistant-avatars-private';
const PUBLIC_AVATAR_BUCKET = 'assistant-avatars';
const PRIVATE_AVATAR_PREFIX = 'private-avatar:';
const PRIVATE_AVATAR_PATH_RE =
  /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/headshot-[a-zA-Z0-9._-]+\.(jpg|jpeg|png|webp|heic|heif)$/i;

function parsePrivateAvatarRef(value: string): { path: string; ownerId: string; ext: string } | null {
  const trimmed = value.trim();
  if (!trimmed.startsWith(PRIVATE_AVATAR_PREFIX)) return null;
  const path = trimmed.slice(PRIVATE_AVATAR_PREFIX.length);
  const match = path.match(PRIVATE_AVATAR_PATH_RE);
  if (!match) return null;
  return { path, ownerId: match[1].toLowerCase(), ext: match[2].toLowerCase() };
}

function extractPublicAvatarObjectPath(avatarUrl: string | null | undefined, profileId: string): string | null {
  if (!avatarUrl) return null;
  const marker = `/storage/v1/object/public/${PUBLIC_AVATAR_BUCKET}/`;
  const idx = avatarUrl.indexOf(marker);
  if (idx === -1) return null;
  const rawPath = avatarUrl.slice(idx + marker.length).split('?')[0];
  let decodedPath: string;
  try {
    decodedPath = decodeURIComponent(rawPath);
  } catch {
    return null;
  }
  if (!decodedPath.toLowerCase().startsWith(`${profileId.toLowerCase()}/`)) return null;
  return decodedPath;
}
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAX_PG_INT = 2_147_483_647;
const VALID_RADII = new Set([5, 10, 20, 30, 50]);
const VALID_MEETING_MODES = new Set<MeetingMode>(['in_person', 'video', 'chat']);
const VALID_APPLICATION_STATUSES = new Set<ApplicationStatus>([
  'draft',
  'submitted',
  'processing',
  'changes_requested',
  'approved',
  'rejected',
]);
const VALID_CHANGE_REQUEST_STATUSES = new Set<ChangeRequestStatus>([
  'pending',
  'approved',
  'rejected',
  'changes_requested',
]);
const VALID_ASSISTANT_STATUSES = new Set<AssistantStatus>([
  'none',
  'draft',
  'submitted',
  'processing',
  'changes_requested',
  'approved_setup_required',
  'active',
  'suspended',
  'rejected',
]);
const VALID_BOOKING_STATUSES = new Set<BookingStatus>([
  'pending',
  'confirmed',
  'in_progress',
  'completed',
  'cancelled',
  'declined',
]);
const VALID_PAYMENT_STATUSES = new Set<PaymentStatus>(['pending', 'confirmed', 'failed', 'refunded']);
const VALID_PAYOUT_STATUSES = new Set<PayoutStatus>([
  'pending',
  'eligible',
  'completed',
  'not_applicable',
]);
const VALID_REFUND_STATUSES = new Set<RefundStatus>(['none', 'requested', 'refunded']);

export interface ApiDependencies {
  rateLimiter: LoginRateLimiter;
  now: () => number;
  createSupabase?: (env: AdminEnv) => SupabaseAdminClient;
}

class HttpError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function jsonResponse(
  body: unknown,
  status = 200,
  extraHeaders?: Record<string, string>,
): Response {
  const headers = applySecurityHeaders(new Headers({ 'Content-Type': 'application/json; charset=utf-8' }));
  if (extraHeaders) {
    for (const [key, value] of Object.entries(extraHeaders)) {
      headers.set(key, value);
    }
  }
  return new Response(JSON.stringify(body), { status, headers });
}

async function readJsonBody(request: Request): Promise<Record<string, unknown>> {
  let parsed: unknown;
  try {
    parsed = await request.json();
  } catch {
    throw new HttpError(400, 'Request body must be valid JSON.');
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new HttpError(400, 'Request body must be a JSON object.');
  }
  return parsed as Record<string, unknown>;
}

function assertUuid(value: string, label = 'ID'): string {
  if (!UUID_RE.test(value)) {
    throw new HttpError(400, `Invalid ${label} format.`);
  }
  return value;
}

function parseOptionalInt(value: unknown, label: string, min = 0, max = MAX_PG_INT): number | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
    throw new HttpError(400, `${label} must be an integer between ${min} and ${max}.`);
  }
  return value;
}

function parseRequiredInt(value: unknown, label: string, min = 0, max = MAX_PG_INT): number {
  const parsed = parseOptionalInt(value, label, min, max);
  if (parsed === undefined) {
    throw new HttpError(400, `${label} is required.`);
  }
  return parsed;
}

function parseOptionalNonEmptyString(value: unknown, label: string): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== 'string' || !value.trim()) {
    throw new HttpError(400, `${label} must be a non-empty string.`);
  }
  return value.trim();
}

function parseRequiredNonEmptyString(value: unknown, label: string): string {
  const parsed = parseOptionalNonEmptyString(value, label);
  if (parsed === undefined) {
    throw new HttpError(400, `${label} is required.`);
  }
  return parsed;
}

function parseMeetingModes(value: unknown, label = 'meeting_modes'): MeetingMode[] {
  if (!Array.isArray(value)) {
    throw new HttpError(400, `${label} must be an array.`);
  }
  const unique = new Set<MeetingMode>();
  for (const item of value) {
    if (typeof item !== 'string' || !VALID_MEETING_MODES.has(item as MeetingMode)) {
      throw new HttpError(400, `${label} contains an invalid meeting mode.`);
    }
    unique.add(item as MeetingMode);
  }
  if (unique.size === 0) {
    throw new HttpError(400, `${label} must include at least one meeting mode.`);
  }
  return [...unique];
}

function parseStringArray(value: unknown, label: string): string[] {
  if (!Array.isArray(value)) {
    throw new HttpError(400, `${label} must be an array of strings.`);
  }
  const cleaned = [
    ...new Set(
      value
        .map((item) => (typeof item === 'string' ? item.trim() : ''))
        .filter((item) => item.length > 0),
    ),
  ];
  if (cleaned.length === 0) {
    throw new HttpError(400, `${label} must contain at least one value.`);
  }
  return cleaned;
}

function isFiniteNumberOrNull(value: unknown): value is number | null {
  return value === null || (typeof value === 'number' && Number.isFinite(value));
}

function getSupabase(env: AdminEnv, deps: ApiDependencies): SupabaseAdminClient {
  if (deps.createSupabase) {
    return deps.createSupabase(env);
  }
  return createSupabaseAdminClient(env.SUPABASE_URL!.trim(), env.SUPABASE_SERVICE_ROLE_KEY!.trim());
}

async function syncAssistantMinHourlyRate(
  supabase: SupabaseAdminClient,
  helperId: string,
): Promise<void> {
  const rows = await supabase.select<HelperServiceRow>(
    'helper_services',
    `select=price_krw,is_active&helper_id=eq.${encodeURIComponent(helperId)}&is_active=eq.true`,
  );
  if (rows.length === 0) return;
  let minRate = rows[0].price_krw;
  for (const row of rows) {
    if (row.price_krw < minRate) {
      minRate = row.price_krw;
    }
  }
  await supabase.update<ProfileRow>('profiles', `id=eq.${encodeURIComponent(helperId)}`, {
    hourly_rate_krw: minRate,
  });
}

async function applyApprovedChangeRequest(
  supabase: SupabaseAdminClient,
  req: AssistantChangeRequestRow,
  adminServiceRates?: Map<string, number>,
): Promise<void> {
  const proposed =
    req.proposed_data && typeof req.proposed_data === 'object' ? req.proposed_data : {};

  if (req.change_type === 'profile') {
    const profilePatch: Record<string, unknown> = {};
    const stringFields = ['display_name', 'tagline', 'bio', 'country', 'city', 'area', 'avatar_url'] as const;
    for (const field of stringFields) {
      if (field in proposed) {
        const val = proposed[field];
        if (val !== null && typeof val !== 'string') {
          throw new HttpError(400, `Invalid proposed ${field}.`);
        }
        profilePatch[field] = typeof val === 'string' ? val.trim() : null;
      }
    }
    if ('nationalities' in proposed) {
      const nats = parseStringArray(proposed.nationalities, 'nationalities');
      profilePatch.nationalities = nats;
      if (!('country' in proposed)) {
        profilePatch.country = nats.join(', ');
      }
    }
    if ('languages' in proposed) {
      const langs = parseStringArray(proposed.languages, 'languages');
      profilePatch.languages = langs;
      profilePatch.preferred_language = langs[0];
    }
    if ('avatar_url' in profilePatch && typeof profilePatch.avatar_url === 'string') {
      const candidate = profilePatch.avatar_url;
      if (candidate.startsWith(PRIVATE_AVATAR_PREFIX)) {
        const parsed = parsePrivateAvatarRef(candidate);
        if (!parsed || parsed.ownerId !== req.auth_user_id.toLowerCase()) {
          throw new HttpError(400, 'Invalid proposed private headshot reference.');
        }
        if (!supabase.downloadStorageObject || !supabase.uploadStorageObject) {
          throw new HttpError(500, 'Storage promotion client is not configured.');
        }

        const existingProfiles = await supabase.select<ProfileRow>(
          'profiles',
          `select=id,avatar_url&id=eq.${encodeURIComponent(req.profile_id)}`,
        );
        const previousPublicPath = extractPublicAvatarObjectPath(
          existingProfiles[0]?.avatar_url,
          req.profile_id,
        );

        const { bytes, contentType } = await supabase.downloadStorageObject(
          PRIVATE_AVATAR_BUCKET,
          parsed.path,
        );
        const rand = crypto.randomUUID().slice(0, 8);
        const publicPath = `${req.profile_id}/avatar-${Date.now()}-${rand}.${parsed.ext}`;
        const { publicUrl } = await supabase.uploadStorageObject(
          PUBLIC_AVATAR_BUCKET,
          publicPath,
          bytes,
          contentType,
        );
        profilePatch.avatar_url = publicUrl;

        try {
          await supabase.update<ProfileRow>(
            'profiles',
            `id=eq.${encodeURIComponent(req.profile_id)}`,
            profilePatch,
          );
        } catch (err) {
          if (supabase.deleteStorageObject) {
            await supabase.deleteStorageObject(PUBLIC_AVATAR_BUCKET, publicPath).catch(() => {});
          }
          throw err;
        }

        // Best-effort cleanup of superseded public avatar and consumed private draft
        if (supabase.deleteStorageObject) {
          if (previousPublicPath && previousPublicPath !== publicPath) {
            await supabase.deleteStorageObject(PUBLIC_AVATAR_BUCKET, previousPublicPath).catch(() => {});
          }
          await supabase.deleteStorageObject(PRIVATE_AVATAR_BUCKET, parsed.path).catch(() => {});
        }
        return;
      }
      if (candidate && !/^https?:\/\//i.test(candidate)) {
        throw new HttpError(400, 'Invalid proposed avatar_url.');
      }
    }
    if (Object.keys(profilePatch).length > 0) {
      await supabase.update<ProfileRow>('profiles', `id=eq.${encodeURIComponent(req.profile_id)}`, profilePatch);
    }
    return;
  }

  if (req.change_type === 'area') {
    const profilePatch: Record<string, unknown> = {};
    if ('public_area_lat' in proposed) {
      if (!isFiniteNumberOrNull(proposed.public_area_lat)) {
        throw new HttpError(400, 'Invalid proposed public_area_lat.');
      }
      profilePatch.public_area_lat = proposed.public_area_lat;
    }
    if ('public_area_lng' in proposed) {
      if (!isFiniteNumberOrNull(proposed.public_area_lng)) {
        throw new HttpError(400, 'Invalid proposed public_area_lng.');
      }
      profilePatch.public_area_lng = proposed.public_area_lng;
    }
    if ('public_area_label' in proposed) {
      if (proposed.public_area_label !== null && typeof proposed.public_area_label !== 'string') {
        throw new HttpError(400, 'Invalid proposed public_area_label.');
      }
      profilePatch.public_area_label =
        typeof proposed.public_area_label === 'string' ? proposed.public_area_label.trim() : null;
    }
    if ('area' in proposed) {
      if (proposed.area !== null && typeof proposed.area !== 'string') {
        throw new HttpError(400, 'Invalid proposed area.');
      }
      profilePatch.area = typeof proposed.area === 'string' ? proposed.area.trim() : null;
    }
    if ('city' in proposed) {
      if (proposed.city !== null && typeof proposed.city !== 'string') {
        throw new HttpError(400, 'Invalid proposed city.');
      }
      if (typeof proposed.city === 'string' && proposed.city.trim()) {
        profilePatch.city = proposed.city.trim();
      }
    }
    if ('operating_radius_km' in proposed) {
      const radius = proposed.operating_radius_km;
      if (typeof radius !== 'number' || !VALID_RADII.has(radius)) {
        throw new HttpError(400, 'operating_radius_km must be one of 5, 10, 20, 30, or 50.');
      }
      profilePatch.operating_radius_km = radius;
    }

    const privatePatch: Record<string, unknown> = {};
    if ('private_korean_address' in proposed) {
      if (
        proposed.private_korean_address !== null &&
        typeof proposed.private_korean_address !== 'string'
      ) {
        throw new HttpError(400, 'Invalid proposed private_korean_address.');
      }
      privatePatch.private_korean_address =
        typeof proposed.private_korean_address === 'string'
          ? proposed.private_korean_address.trim()
          : null;
    }
    if ('base_lat' in proposed) {
      if (!isFiniteNumberOrNull(proposed.base_lat)) {
        throw new HttpError(400, 'Invalid proposed base_lat.');
      }
      privatePatch.base_lat = proposed.base_lat;
    }
    if ('base_lng' in proposed) {
      if (!isFiniteNumberOrNull(proposed.base_lng)) {
        throw new HttpError(400, 'Invalid proposed base_lng.');
      }
      privatePatch.base_lng = proposed.base_lng;
    }

    if (Object.keys(profilePatch).length > 0) {
      await supabase.update<ProfileRow>('profiles', `id=eq.${encodeURIComponent(req.profile_id)}`, profilePatch);
    }
    if (Object.keys(privatePatch).length > 0) {
      await supabase.insert<AssistantPrivateDetailsRow>(
        'assistant_private_details',
        {
          profile_id: req.profile_id,
          auth_user_id: req.auth_user_id,
          ...privatePatch,
        },
        { upsert: true, onConflict: 'profile_id' },
      );
    }
    return;
  }

  if (req.change_type === 'payout') {
    const payoutPatch: Record<string, unknown> = {};
    for (const field of [
      'payout_bank_name',
      'payout_account_holder',
      'payout_account_number',
    ] as const) {
      if (field in proposed) {
        const val = proposed[field];
        if (val !== null && typeof val !== 'string') {
          throw new HttpError(400, `Invalid proposed ${field}.`);
        }
        payoutPatch[field] = typeof val === 'string' ? val.trim() : null;
      }
    }
    if (Object.keys(payoutPatch).length > 0) {
      await supabase.insert<AssistantPrivateDetailsRow>(
        'assistant_private_details',
        {
          profile_id: req.profile_id,
          auth_user_id: req.auth_user_id,
          ...payoutPatch,
        },
        { upsert: true, onConflict: 'profile_id' },
      );
    }
    return;
  }

  if (req.change_type === 'services') {
    const rawList = Array.isArray(proposed)
      ? proposed
      : Array.isArray((proposed as Record<string, unknown>).services)
        ? ((proposed as Record<string, unknown>).services as unknown[])
        : null;

    if (!rawList) {
      throw new HttpError(400, 'Proposed services change must include a services array.');
    }

    const [existingRows, catalogServices] = await Promise.all([
      supabase.select<HelperServiceRow>(
        'helper_services',
        `select=id,service_id,price_krw,is_active&helper_id=eq.${encodeURIComponent(req.profile_id)}`,
      ),
      supabase.select<ServiceRow>('services', 'select=id,default_hourly_rate_krw'),
    ]);
    const existingPriceByServiceId = new Map(existingRows.map((row) => [row.service_id, row.price_krw]));
    const defaultPriceByServiceId = new Map(
      catalogServices.map((svc) => [svc.id, svc.default_hourly_rate_krw]),
    );

    const upsertRows: Array<Record<string, unknown>> = [];
    const proposedServiceIds = new Set<string>();

    for (const entry of rawList) {
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
        throw new HttpError(400, 'Each proposed service must be an object.');
      }
      const rec = entry as Record<string, unknown>;
      const serviceId = assertUuid(String(rec.service_id ?? ''), 'service_id');
      const adminOverride = adminServiceRates?.get(serviceId);
      const fallbackRate =
        existingPriceByServiceId.get(serviceId) ??
        defaultPriceByServiceId.get(serviceId) ??
        20000;
      const priceKrw =
        adminOverride !== undefined
          ? adminOverride
          : rec.price_krw !== undefined && rec.price_krw !== null && rec.price_krw !== ''
            ? parseRequiredInt(rec.price_krw, 'price_krw', 0, MAX_PG_INT)
            : fallbackRate;
      const meetingModes = parseMeetingModes(rec.meeting_modes, 'meeting_modes');
      const isActive = rec.is_active === undefined ? true : Boolean(rec.is_active);
      const row: Record<string, unknown> = {
        helper_id: req.profile_id,
        service_id: serviceId,
        price_krw: priceKrw,
        duration_minutes: 60,
        meeting_modes: meetingModes,
        is_active: isActive,
      };
      if ('notes' in rec) {
        row.notes = typeof rec.notes === 'string' ? rec.notes.trim() || null : null;
      }
      upsertRows.push(row);
      proposedServiceIds.add(serviceId);
    }

    if (upsertRows.length > 0) {
      await supabase.insert<HelperServiceRow>('helper_services', upsertRows, {
        upsert: true,
        onConflict: 'helper_id,service_id',
      });
    }

    // Deactivate any previously active services removed from the assistant's proposed list
    for (const row of existingRows) {
      if (row.is_active && !proposedServiceIds.has(row.service_id)) {
        await supabase.update<HelperServiceRow>(
          'helper_services',
          `id=eq.${encodeURIComponent(row.id)}`,
          { is_active: false },
        );
      }
    }

    await syncAssistantMinHourlyRate(supabase, req.profile_id);
    return;
  }

  if (req.change_type === 'availability') {
    const rawWeekly = (proposed as Record<string, unknown>).weekly_availability;
    const rawExclusions = (proposed as Record<string, unknown>).date_exclusions;

    if (rawWeekly !== undefined) {
      if (!Array.isArray(rawWeekly)) {
        throw new HttpError(400, 'weekly_availability must be an array.');
      }
      const nextWindows: Array<{ day_of_week: number; start_minute: number; end_minute: number }> = [];
      const nextKeys = new Set<string>();
      for (const entry of rawWeekly) {
        if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
          throw new HttpError(400, 'Each availability window must be an object.');
        }
        const rec = entry as Record<string, unknown>;
        const day = parseRequiredInt(rec.day_of_week, 'day_of_week', 0, 6);
        const start = parseRequiredInt(rec.start_minute, 'start_minute', 0, 1410);
        const end = parseRequiredInt(rec.end_minute, 'end_minute', 30, 1440);
        if (start % 30 !== 0 || end % 30 !== 0 || end <= start) {
          throw new HttpError(400, 'Availability windows must use 30-minute increments with end > start.');
        }
        const key = `${day}:${start}:${end}`;
        if (!nextKeys.has(key)) {
          nextKeys.add(key);
          nextWindows.push({ day_of_week: day, start_minute: start, end_minute: end });
        }
      }

      const existingWeekly = await supabase.select<{
        id: string;
        day_of_week: number;
        start_minute: number;
        end_minute: number;
        is_active: boolean;
      }>(
        'assistant_weekly_availability',
        `select=id,day_of_week,start_minute,end_minute,is_active&helper_id=eq.${encodeURIComponent(req.profile_id)}`,
      );

      for (const row of existingWeekly) {
        const key = `${row.day_of_week}:${row.start_minute}:${row.end_minute}`;
        if (row.is_active && !nextKeys.has(key)) {
          await supabase.update(
            'assistant_weekly_availability',
            `id=eq.${encodeURIComponent(row.id)}`,
            { is_active: false },
          );
        }
      }

      if (nextWindows.length > 0) {
        await supabase.insert(
          'assistant_weekly_availability',
          nextWindows.map((w) => ({
            helper_id: req.profile_id,
            day_of_week: w.day_of_week,
            start_minute: w.start_minute,
            end_minute: w.end_minute,
            is_active: true,
          })),
          { upsert: true, onConflict: 'helper_id,day_of_week,start_minute,end_minute' },
        );
      }
    }

    if (rawExclusions !== undefined) {
      if (!Array.isArray(rawExclusions)) {
        throw new HttpError(400, 'date_exclusions must be an array.');
      }
      const nextExclusions: Array<{ excluded_date: string; reason: string | null }> = [];
      const nextDateSet = new Set<string>();
      for (const entry of rawExclusions) {
        let dateStr = '';
        let reason: string | null = null;
        if (typeof entry === 'string') {
          dateStr = entry.trim();
        } else if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
          const rec = entry as Record<string, unknown>;
          dateStr = String(rec.excluded_date ?? rec.date ?? '').trim();
          reason = typeof rec.reason === 'string' ? rec.reason.trim() || null : null;
        }
        if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
          throw new HttpError(400, `Invalid excluded date "${dateStr}".`);
        }
        if (!nextDateSet.has(dateStr)) {
          nextDateSet.add(dateStr);
          nextExclusions.push({ excluded_date: dateStr, reason });
        }
      }

      const existingExcl = await supabase.select<{ id: string; excluded_date: string }>(
        'assistant_date_exclusions',
        `select=id,excluded_date&helper_id=eq.${encodeURIComponent(req.profile_id)}`,
      );
      for (const row of existingExcl) {
        if (!nextDateSet.has(row.excluded_date)) {
          await supabase.delete('assistant_date_exclusions', `id=eq.${encodeURIComponent(row.id)}`);
        }
      }

      if (nextExclusions.length > 0) {
        await supabase.insert(
          'assistant_date_exclusions',
          nextExclusions.map((e) => ({
            helper_id: req.profile_id,
            excluded_date: e.excluded_date,
            reason: e.reason,
          })),
          { upsert: true, onConflict: 'helper_id,excluded_date' },
        );
      }
    }
  }
}

export async function handleApiRequest(
  request: Request,
  env: AdminEnv,
  deps: ApiDependencies,
): Promise<Response> {
  const url = new URL(request.url);
  const pathname = url.pathname;
  const method = request.method.toUpperCase();

  try {
    // Public health endpoint (never leaks secrets)
    if (pathname === '/healthz' && method === 'GET') {
      const config = validateAdminConfig(env);
      return jsonResponse({
        ok: true,
        service: 'kassist-admin',
        configured: config.ok,
      });
    }

    // Logout is allowed even if config/session is stale, still protected by CSRF
    if (pathname === '/api/auth/logout' && method === 'POST') {
      if (!verifyCsrf(request)) {
        return jsonResponse({ error: 'CSRF validation failed.' }, 403);
      }
      return jsonResponse(
        { authenticated: false },
        200,
        { 'Set-Cookie': buildClearSessionCookie(request) },
      );
    }

    // All remaining API routes fail CLOSED when required environment config is missing
    const config = validateAdminConfig(env);
    if (!config.ok) {
      return jsonResponse(
        {
          error: 'Admin service is not configured. Required environment variables are missing.',
        },
        503,
      );
    }

    // Auth status endpoint
    if (pathname === '/api/auth/me' && method === 'GET') {
      const session = await getAuthenticatedSession(request, env, deps.now());
      if (!session) {
        return jsonResponse({ authenticated: false }, 200);
      }
      return jsonResponse({
        authenticated: true,
        username: session.username,
        expiresAt: session.expiresAt,
      });
    }

    // Login endpoint
    if (pathname === '/api/auth/login' && method === 'POST') {
      if (!verifyCsrf(request)) {
        return jsonResponse({ error: 'CSRF validation failed.' }, 403);
      }
      const ip = getClientIp(request);
      const nowMs = deps.now();
      const rateCheck = deps.rateLimiter.check(ip, nowMs);
      if (!rateCheck.allowed) {
        return jsonResponse(
          {
            error: 'Too many failed login attempts. Please wait and try again.',
            retryAfterSeconds: rateCheck.retryAfterSeconds,
          },
          429,
          { 'Retry-After': String(rateCheck.retryAfterSeconds) },
        );
      }

      const body = await readJsonBody(request);
      const username = typeof body.username === 'string' ? body.username.trim() : '';
      const password = typeof body.password === 'string' ? body.password : '';
      if (!username || !password) {
        return jsonResponse({ error: 'Username and password are required.' }, 400);
      }

      const valid = await verifyCredentials(env, username, password);
      if (!valid) {
        deps.rateLimiter.recordFailure(ip, nowMs);
        return jsonResponse({ error: 'Invalid username or password.' }, 401);
      }

      deps.rateLimiter.reset(ip);
      const { token, session } = await createSessionToken(env, env.ADMIN_USERNAME!.trim(), nowMs);
      return jsonResponse(
        {
          authenticated: true,
          username: session.username,
          expiresAt: session.expiresAt,
        },
        200,
        { 'Set-Cookie': buildSessionCookie(request, token) },
      );
    }

    // Strictly require authenticated session for all other /api/* routes
    const session = await getAuthenticatedSession(request, env, deps.now());
    if (!session) {
      return jsonResponse({ error: 'Authentication required.' }, 401);
    }

    // CSRF protection for all state-changing authenticated API routes
    if (method !== 'GET' && method !== 'HEAD' && !verifyCsrf(request)) {
      return jsonResponse({ error: 'CSRF validation failed.' }, 403);
    }

    const supabase = getSupabase(env, deps);

    // -----------------------------------------------------------------------
    // 0. Authenticated Admin Private Avatar Preview Proxy (#75)
    // -----------------------------------------------------------------------
    if (pathname === '/api/avatar-preview' && (method === 'GET' || method === 'HEAD')) {
      const ref = url.searchParams.get('ref')?.trim() ?? '';
      const parsed = parsePrivateAvatarRef(ref);
      if (!parsed) {
        throw new HttpError(400, 'Invalid private avatar reference.');
      }
      if (!supabase.downloadStorageObject) {
        throw new HttpError(500, 'Storage download client is not configured.');
      }
      const { bytes, contentType } = await supabase.downloadStorageObject(
        PRIVATE_AVATAR_BUCKET,
        parsed.path,
      );
      const headers = applySecurityHeaders(
        new Headers({
          'Content-Type': contentType,
        }),
      );
      headers.set('Cache-Control', 'private, no-store');
      return new Response(method === 'HEAD' ? null : bytes, { status: 200, headers });
    }

    // -----------------------------------------------------------------------
    // 1. Applications
    // -----------------------------------------------------------------------
    if (pathname === '/api/applications' && method === 'GET') {
      const statusParam = url.searchParams.get('status')?.trim();
      const filters: string[] = ['select=*', 'order=updated_at.desc'];
      if (statusParam && statusParam !== 'all') {
        if (!VALID_APPLICATION_STATUSES.has(statusParam as ApplicationStatus)) {
          throw new HttpError(400, 'Invalid application status filter.');
        }
        filters.push(`status=eq.${encodeURIComponent(statusParam)}`);
      }

      const [applications, services, profiles] = await Promise.all([
        supabase.select<AssistantApplicationRow>('assistant_applications', filters.join('&')),
        supabase.select<ServiceRow>('services', 'select=*&order=sort_order.asc,name.asc'),
        supabase.select<ProfileRow>(
          'profiles',
          'select=id,display_name,assistant_status,is_active,role',
        ),
      ]);

      const serviceMap = new Map(services.map((s) => [s.id, s]));
      const profileMap = new Map(profiles.map((p) => [p.id, p]));

      const enriched = applications.map((app) => {
        const profile = profileMap.get(app.profile_id);
        const selected = Array.isArray(app.selected_services) ? app.selected_services : [];
        return {
          ...app,
          profile_display_name: profile?.display_name ?? null,
          profile_assistant_status: profile?.assistant_status ?? null,
          selected_services_resolved: selected.map((item) => {
            const svc = serviceMap.get(item.service_id);
            return {
              ...item,
              service_name: svc?.name ?? item.service_id,
              service_slug: svc?.slug ?? null,
              default_hourly_rate_krw: svc?.default_hourly_rate_krw ?? 20000,
              min_hourly_rate_krw: svc?.min_hourly_rate_krw ?? 15000,
              max_hourly_rate_krw: svc?.max_hourly_rate_krw ?? 35000,
            };
          }),
        };
      });

      return jsonResponse({ applications: enriched, services });
    }

    const appReviewMatch = pathname.match(/^\/api\/applications\/([^/]+)\/review$/);
    if (appReviewMatch && method === 'POST') {
      const appId = assertUuid(appReviewMatch[1], 'application ID');
      const body = await readJsonBody(request);
      const action = body.action;
      if (
        action !== 'processing' &&
        action !== 'approved' &&
        action !== 'changes_requested' &&
        action !== 'rejected'
      ) {
        throw new HttpError(
          400,
          'action must be one of processing, approved, changes_requested, or rejected.',
        );
      }

      const reviewerNote =
        typeof body.reviewer_note === 'string' ? body.reviewer_note.trim() : '';
      if (action === 'changes_requested' && !reviewerNote) {
        throw new HttpError(400, 'reviewer_note is required when requesting changes.');
      }

      const existingRows = await supabase.select<AssistantApplicationRow>(
        'assistant_applications',
        `select=*&id=eq.${encodeURIComponent(appId)}`,
      );
      const existing = existingRows[0];
      if (!existing) {
        throw new HttpError(404, 'Application not found.');
      }

      const patch: Record<string, unknown> = {
        status: action,
        reviewer_note: reviewerNote || null,
      };
      if (action !== 'processing') {
        patch.reviewed_at = new Date(deps.now()).toISOString();
      }

      if (action === 'approved' && body.service_rates !== undefined) {
        if (!body.service_rates || typeof body.service_rates !== 'object' || Array.isArray(body.service_rates)) {
          throw new HttpError(400, 'service_rates must be an object mapping service_id to KRW integer.');
        }
        const rateMap = new Map<string, number>();
        for (const [svcId, rawRate] of Object.entries(body.service_rates as Record<string, unknown>)) {
          if (rawRate === null || rawRate === undefined || rawRate === '') continue;
          assertUuid(svcId, 'service_id');
          rateMap.set(svcId, parseRequiredInt(rawRate, `rate for ${svcId}`, 0, MAX_PG_INT));
        }

        const currentSelected: SelectedServiceItem[] = Array.isArray(existing.selected_services)
          ? existing.selected_services
          : [];
        patch.selected_services = currentSelected.map((item) => {
          const override = rateMap.get(item.service_id);
          if (override !== undefined) {
            return { ...item, assigned_hourly_rate_krw: override };
          }
          return item;
        });
      }

      const updated = await supabase.update<AssistantApplicationRow>(
        'assistant_applications',
        `id=eq.${encodeURIComponent(appId)}`,
        patch,
      );
      return jsonResponse({ application: updated[0] ?? null });
    }

    // -----------------------------------------------------------------------
    // 2. Change Requests
    // -----------------------------------------------------------------------
    if (pathname === '/api/change-requests' && method === 'GET') {
      const statusParam = url.searchParams.get('status')?.trim();
      const filters: string[] = ['select=*', 'order=created_at.desc'];
      if (statusParam && statusParam !== 'all') {
        if (!VALID_CHANGE_REQUEST_STATUSES.has(statusParam as ChangeRequestStatus)) {
          throw new HttpError(400, 'Invalid change request status filter.');
        }
        filters.push(`status=eq.${encodeURIComponent(statusParam)}`);
      }

      const [requests, profiles, privateDetails, services, helperServices] = await Promise.all([
        supabase.select<AssistantChangeRequestRow>('assistant_change_requests', filters.join('&')),
        supabase.select<ProfileRow>(
          'profiles',
          'select=id,display_name,tagline,bio,languages,country,city,area,public_area_label,operating_radius_km,assistant_status,is_active',
        ),
        supabase.select<AssistantPrivateDetailsRow>('assistant_private_details', 'select=*'),
        supabase.select<ServiceRow>('services', 'select=id,slug,name,default_hourly_rate_krw,min_hourly_rate_krw,max_hourly_rate_krw'),
        supabase.select<HelperServiceRow>('helper_services', 'select=helper_id,service_id,price_krw,is_active'),
      ]);

      const profileMap = new Map(profiles.map((p) => [p.id, p]));
      const privateMap = new Map(privateDetails.map((d) => [d.profile_id, d]));
      const serviceNames = Object.fromEntries(services.map((s) => [s.id, s.name]));
      const serviceDefaults = Object.fromEntries(services.map((s) => [s.id, s.default_hourly_rate_krw]));
      const helperServiceRates: Record<string, number> = {};
      for (const hs of helperServices) {
        helperServiceRates[`${hs.helper_id}:${hs.service_id}`] = hs.price_krw;
      }

      const enriched = requests.map((req) => ({
        ...req,
        assistant: profileMap.get(req.profile_id) ?? null,
        private_details: privateMap.get(req.profile_id) ?? null,
      }));

      return jsonResponse({
        change_requests: enriched,
        service_names: serviceNames,
        service_defaults: serviceDefaults,
        helper_service_rates: helperServiceRates,
      });
    }

    const changeReviewMatch = pathname.match(/^\/api\/change-requests\/([^/]+)\/review$/);
    if (changeReviewMatch && method === 'POST') {
      const reqId = assertUuid(changeReviewMatch[1], 'change request ID');
      const body = await readJsonBody(request);
      const action = body.action;
      if (action !== 'approved' && action !== 'changes_requested' && action !== 'rejected') {
        throw new HttpError(400, 'action must be one of approved, changes_requested, or rejected.');
      }

      const reviewerNote =
        typeof body.reviewer_note === 'string' ? body.reviewer_note.trim() : '';
      if (action === 'changes_requested' && !reviewerNote) {
        throw new HttpError(400, 'reviewer_note is required when requesting changes.');
      }

      const existingRows = await supabase.select<AssistantChangeRequestRow>(
        'assistant_change_requests',
        `select=*&id=eq.${encodeURIComponent(reqId)}`,
      );
      const existing = existingRows[0];
      if (!existing) {
        throw new HttpError(404, 'Change request not found.');
      }
      if (existing.status === 'approved') {
        throw new HttpError(409, 'Change request has already been approved and applied.');
      }

      let adminServiceRates: Map<string, number> | undefined;
      if (action === 'approved' && body.service_rates !== undefined) {
        if (!body.service_rates || typeof body.service_rates !== 'object' || Array.isArray(body.service_rates)) {
          throw new HttpError(400, 'service_rates must be an object mapping service_id to KRW integer.');
        }
        adminServiceRates = new Map<string, number>();
        for (const [svcId, rawRate] of Object.entries(body.service_rates as Record<string, unknown>)) {
          if (rawRate === null || rawRate === undefined || rawRate === '') continue;
          assertUuid(svcId, 'service_id');
          adminServiceRates.set(svcId, parseRequiredInt(rawRate, `rate for ${svcId}`, 0, MAX_PG_INT));
        }
      }

      if (action === 'approved') {
        await applyApprovedChangeRequest(supabase, existing, adminServiceRates);
      }

      const updated = await supabase.update<AssistantChangeRequestRow>(
        'assistant_change_requests',
        `id=eq.${encodeURIComponent(reqId)}`,
        {
          status: action,
          reviewer_note: reviewerNote || null,
          reviewed_at: new Date(deps.now()).toISOString(),
        },
      );

      return jsonResponse({ change_request: updated[0] ?? null });
    }

    // -----------------------------------------------------------------------
    // 3. Assistants
    // -----------------------------------------------------------------------
    if (pathname === '/api/assistants' && method === 'GET') {
      const statusParam = url.searchParams.get('status')?.trim();
      if (statusParam && statusParam !== 'all' && !VALID_ASSISTANT_STATUSES.has(statusParam as AssistantStatus)) {
        throw new HttpError(400, 'Invalid assistant status filter.');
      }

      const [profiles, helperServices, privateDetails, services] = await Promise.all([
        supabase.select<ProfileRow>(
          'profiles',
          'select=*&or=(role.eq.helper,assistant_status.neq.none)&order=display_name.asc',
        ),
        supabase.select<HelperServiceRow>('helper_services', 'select=*&order=service_id.asc'),
        supabase.select<AssistantPrivateDetailsRow>('assistant_private_details', 'select=*'),
        supabase.select<ServiceRow>('services', 'select=*&order=sort_order.asc,name.asc'),
      ]);

      const serviceMap = new Map(services.map((s) => [s.id, s]));
      const privateMap = new Map(privateDetails.map((d) => [d.profile_id, d]));
      const offeringsByHelper = new Map<string, Array<HelperServiceRow & { service_name: string; service_slug: string | null; default_hourly_rate_krw: number | null }>>();

      for (const hs of helperServices) {
        const svc = serviceMap.get(hs.service_id);
        const list = offeringsByHelper.get(hs.helper_id) ?? [];
        list.push({
          ...hs,
          service_name: svc?.name ?? hs.service_id,
          service_slug: svc?.slug ?? null,
          default_hourly_rate_krw: svc?.default_hourly_rate_krw ?? null,
        });
        offeringsByHelper.set(hs.helper_id, list);
      }

      const filtered = statusParam && statusParam !== 'all'
        ? profiles.filter((p) => p.assistant_status === statusParam)
        : profiles;

      const assistants = filtered.map((profile) => ({
        ...profile,
        private_details: privateMap.get(profile.id) ?? null,
        offerings: offeringsByHelper.get(profile.id) ?? [],
      }));

      return jsonResponse({ assistants, services });
    }

    const assistantStatusMatch = pathname.match(/^\/api\/assistants\/([^/]+)\/status$/);
    if (assistantStatusMatch && method === 'PATCH') {
      const assistantId = assertUuid(assistantStatusMatch[1], 'assistant ID');
      const body = await readJsonBody(request);
      let target: 'active' | 'suspended' | null = null;
      if (body.action === 'activate' || body.assistant_status === 'active') {
        target = 'active';
      } else if (body.action === 'suspend' || body.assistant_status === 'suspended') {
        target = 'suspended';
      }
      if (!target) {
        throw new HttpError(400, 'Specify action ("activate" | "suspend") or assistant_status ("active" | "suspended").');
      }

      const existing = await supabase.select<ProfileRow>(
        'profiles',
        `select=id,role,is_active,assistant_status&id=eq.${encodeURIComponent(assistantId)}`,
      );
      if (!existing[0]) {
        throw new HttpError(404, 'Assistant profile not found.');
      }

      const patch =
        target === 'active'
          ? { is_active: true, assistant_status: 'active', role: 'helper' }
          : { is_active: false, assistant_status: 'suspended' };

      const updated = await supabase.update<ProfileRow>(
        'profiles',
        `id=eq.${encodeURIComponent(assistantId)}`,
        patch,
      );
      return jsonResponse({ assistant: updated[0] ?? null });
    }

    const assistantServiceMatch = pathname.match(/^\/api\/assistants\/([^/]+)\/services\/([^/]+)$/);
    if (assistantServiceMatch && method === 'PATCH') {
      const assistantId = assertUuid(assistantServiceMatch[1], 'assistant ID');
      const serviceOrRowId = assertUuid(assistantServiceMatch[2], 'service ID');
      const body = await readJsonBody(request);

      const priceKrw = parseOptionalInt(body.price_krw, 'price_krw', 0, MAX_PG_INT);
      const isActive = body.is_active === undefined ? undefined : Boolean(body.is_active);
      const meetingModes =
        body.meeting_modes === undefined ? undefined : parseMeetingModes(body.meeting_modes);
      const notes =
        body.notes === undefined
          ? undefined
          : typeof body.notes === 'string'
            ? body.notes.trim() || null
            : null;

      if (
        priceKrw === undefined &&
        isActive === undefined &&
        meetingModes === undefined &&
        notes === undefined
      ) {
        throw new HttpError(400, 'Provide at least one field to update (price_krw, is_active, meeting_modes, or notes).');
      }

      let rows = await supabase.select<HelperServiceRow>(
        'helper_services',
        `select=*&helper_id=eq.${encodeURIComponent(assistantId)}&service_id=eq.${encodeURIComponent(serviceOrRowId)}`,
      );
      if (!rows[0]) {
        rows = await supabase.select<HelperServiceRow>(
          'helper_services',
          `select=*&helper_id=eq.${encodeURIComponent(assistantId)}&id=eq.${encodeURIComponent(serviceOrRowId)}`,
        );
      }

      let saved: HelperServiceRow | null = null;
      if (rows[0]) {
        const patch: Record<string, unknown> = {};
        if (priceKrw !== undefined) patch.price_krw = priceKrw;
        if (isActive !== undefined) patch.is_active = isActive;
        if (meetingModes !== undefined) patch.meeting_modes = meetingModes;
        if (notes !== undefined) patch.notes = notes;
        const updated = await supabase.update<HelperServiceRow>(
          'helper_services',
          `id=eq.${encodeURIComponent(rows[0].id)}`,
          patch,
        );
        saved = updated[0] ?? null;
      } else {
        // Allow creating a new per-assistant service offering if serviceOrRowId is a valid service_id
        if (priceKrw === undefined) {
          throw new HttpError(404, 'Assistant service offering not found.');
        }
        const svcRows = await supabase.select<ServiceRow>(
          'services',
          `select=id&id=eq.${encodeURIComponent(serviceOrRowId)}`,
        );
        if (!svcRows[0]) {
          throw new HttpError(404, 'Assistant service offering not found.');
        }
        const inserted = await supabase.insert<HelperServiceRow>('helper_services', {
          helper_id: assistantId,
          service_id: serviceOrRowId,
          price_krw: priceKrw,
          duration_minutes: 60,
          meeting_modes: meetingModes ?? ['in_person'],
          notes: notes ?? null,
          is_active: isActive ?? true,
        });
        saved = inserted[0] ?? null;
      }

      await syncAssistantMinHourlyRate(supabase, assistantId);
      return jsonResponse({ offering: saved });
    }

    // -----------------------------------------------------------------------
    // 4. Services & Pricing
    // -----------------------------------------------------------------------
    if (pathname === '/api/services' && method === 'GET') {
      const services = await supabase.select<ServiceRow>(
        'services',
        'select=*&order=sort_order.asc,name.asc',
      );
      return jsonResponse({ services });
    }

    if (pathname === '/api/services' && method === 'POST') {
      const body = await readJsonBody(request);
      const name = parseRequiredNonEmptyString(body.name, 'name');
      const slug = parseRequiredNonEmptyString(body.slug, 'slug').toLowerCase();
      if (!SLUG_RE.test(slug)) {
        throw new HttpError(400, 'slug must be lowercase letters, numbers, and hyphens only.');
      }
      const category = parseRequiredNonEmptyString(body.category, 'category');
      const description = parseRequiredNonEmptyString(body.description, 'description');
      const iconName = parseRequiredNonEmptyString(body.icon_name, 'icon_name');
      const defaultRate = parseRequiredInt(body.default_hourly_rate_krw, 'default_hourly_rate_krw');
      const minRate = parseRequiredInt(body.min_hourly_rate_krw, 'min_hourly_rate_krw');
      const maxRate = parseRequiredInt(body.max_hourly_rate_krw, 'max_hourly_rate_krw');
      if (maxRate < minRate) {
        throw new HttpError(400, 'max_hourly_rate_krw must be greater than or equal to min_hourly_rate_krw.');
      }
      const defaultDuration = parseOptionalInt(body.default_duration_minutes, 'default_duration_minutes', 30, 480) ?? 60;
      const sortOrder = parseOptionalInt(body.sort_order, 'sort_order', -1000, 10000) ?? 0;
      const isActive = body.is_active === undefined ? true : Boolean(body.is_active);

      const created = await supabase.insert<ServiceRow>('services', {
        name,
        slug,
        category,
        description,
        icon_name: iconName,
        default_duration_minutes: defaultDuration,
        default_hourly_rate_krw: defaultRate,
        min_hourly_rate_krw: minRate,
        max_hourly_rate_krw: maxRate,
        sort_order: sortOrder,
        is_active: isActive,
      });

      return jsonResponse({ service: created[0] ?? null }, 201);
    }

    const servicePatchMatch = pathname.match(/^\/api\/services\/([^/]+)$/);
    if (servicePatchMatch && method === 'PATCH') {
      const serviceId = assertUuid(servicePatchMatch[1], 'service ID');
      const body = await readJsonBody(request);

      const existingRows = await supabase.select<ServiceRow>(
        'services',
        `select=*&id=eq.${encodeURIComponent(serviceId)}`,
      );
      const existing = existingRows[0];
      if (!existing) {
        throw new HttpError(404, 'Service not found.');
      }

      const patch: Record<string, unknown> = {};
      const name = parseOptionalNonEmptyString(body.name, 'name');
      if (name !== undefined) patch.name = name;
      const slug = parseOptionalNonEmptyString(body.slug, 'slug');
      if (slug !== undefined) {
        const lower = slug.toLowerCase();
        if (!SLUG_RE.test(lower)) {
          throw new HttpError(400, 'slug must be lowercase letters, numbers, and hyphens only.');
        }
        patch.slug = lower;
      }
      const category = parseOptionalNonEmptyString(body.category, 'category');
      if (category !== undefined) patch.category = category;
      const description = parseOptionalNonEmptyString(body.description, 'description');
      if (description !== undefined) patch.description = description;
      const iconName = parseOptionalNonEmptyString(body.icon_name, 'icon_name');
      if (iconName !== undefined) patch.icon_name = iconName;

      const defaultDuration = parseOptionalInt(body.default_duration_minutes, 'default_duration_minutes', 30, 480);
      if (defaultDuration !== undefined) patch.default_duration_minutes = defaultDuration;

      const defaultRate = parseOptionalInt(body.default_hourly_rate_krw, 'default_hourly_rate_krw');
      if (defaultRate !== undefined) patch.default_hourly_rate_krw = defaultRate;

      const minRate = parseOptionalInt(body.min_hourly_rate_krw, 'min_hourly_rate_krw');
      if (minRate !== undefined) patch.min_hourly_rate_krw = minRate;

      const maxRate = parseOptionalInt(body.max_hourly_rate_krw, 'max_hourly_rate_krw');
      if (maxRate !== undefined) patch.max_hourly_rate_krw = maxRate;

      const nextMin = minRate ?? existing.min_hourly_rate_krw;
      const nextMax = maxRate ?? existing.max_hourly_rate_krw;
      if (nextMax < nextMin) {
        throw new HttpError(400, 'max_hourly_rate_krw must be greater than or equal to min_hourly_rate_krw.');
      }

      const sortOrder = parseOptionalInt(body.sort_order, 'sort_order', -1000, 10000);
      if (sortOrder !== undefined) patch.sort_order = sortOrder;

      if (body.is_active !== undefined) {
        patch.is_active = Boolean(body.is_active);
      }

      if (Object.keys(patch).length === 0) {
        throw new HttpError(400, 'No valid fields provided to update.');
      }

      const updated = await supabase.update<ServiceRow>(
        'services',
        `id=eq.${encodeURIComponent(serviceId)}`,
        patch,
      );
      return jsonResponse({ service: updated[0] ?? null });
    }

    // -----------------------------------------------------------------------
    // 5. Bookings, Manual Payments, Payouts & Bank Settings
    // -----------------------------------------------------------------------
    if (pathname === '/api/bookings' && method === 'GET') {
      const filters: string[] = [
        'select=*,seeker:profiles!bookings_seeker_id_fkey(id,display_name),helper:profiles!bookings_helper_id_fkey(id,display_name,area,city),service:services!bookings_service_id_fkey(id,slug,name)',
        'order=created_at.desc',
      ];

      const status = url.searchParams.get('status')?.trim();
      if (status && status !== 'all') {
        if (!VALID_BOOKING_STATUSES.has(status as BookingStatus)) {
          throw new HttpError(400, 'Invalid booking status filter.');
        }
        filters.push(`status=eq.${encodeURIComponent(status)}`);
      }

      const paymentStatus = url.searchParams.get('payment_status')?.trim();
      if (paymentStatus && paymentStatus !== 'all') {
        if (!VALID_PAYMENT_STATUSES.has(paymentStatus as PaymentStatus)) {
          throw new HttpError(400, 'Invalid payment_status filter.');
        }
        filters.push(`payment_status=eq.${encodeURIComponent(paymentStatus)}`);
      }

      const payoutStatus = url.searchParams.get('payout_status')?.trim();
      if (payoutStatus && payoutStatus !== 'all') {
        if (!VALID_PAYOUT_STATUSES.has(payoutStatus as PayoutStatus)) {
          throw new HttpError(400, 'Invalid payout_status filter.');
        }
        filters.push(`payout_status=eq.${encodeURIComponent(payoutStatus)}`);
      }

      const refundStatus = url.searchParams.get('refund_status')?.trim();
      if (refundStatus && refundStatus !== 'all') {
        if (!VALID_REFUND_STATUSES.has(refundStatus as RefundStatus)) {
          throw new HttpError(400, 'Invalid refund_status filter.');
        }
        filters.push(`refund_status=eq.${encodeURIComponent(refundStatus)}`);
      }

      const [bookings, privateDetails] = await Promise.all([
        supabase.select<BookingRow>('bookings', filters.join('&')),
        supabase.select<AssistantPrivateDetailsRow>('assistant_private_details', 'select=*'),
      ]);

      const privateByHelper = new Map(privateDetails.map((d) => [d.profile_id, d]));
      const enriched = bookings.map((booking) => {
        const priv = privateByHelper.get(booking.helper_id);
        return {
          ...booking,
          client_name: booking.seeker?.display_name ?? booking.seeker_id,
          assistant_name: booking.helper?.display_name ?? booking.helper_id,
          service_name: booking.service?.name ?? booking.service_id,
          assistant_payout_details: priv
            ? {
                payout_bank_name: priv.payout_bank_name,
                payout_account_holder: priv.payout_account_holder,
                payout_account_number: priv.payout_account_number,
                preferred_contact_method: priv.preferred_contact_method,
                preferred_contact_handle: priv.preferred_contact_handle,
              }
            : null,
        };
      });

      return jsonResponse({ bookings: enriched });
    }

    const verifyPaymentMatch = pathname.match(/^\/api\/bookings\/([^/]+)\/verify-payment$/);
    if (verifyPaymentMatch && method === 'POST') {
      const bookingId = assertUuid(verifyPaymentMatch[1], 'booking ID');
      const rows = await supabase.select<BookingRow>(
        'bookings',
        `select=*&id=eq.${encodeURIComponent(bookingId)}`,
      );
      const booking = rows[0];
      if (!booking) {
        throw new HttpError(404, 'Booking not found.');
      }
      if (booking.payment_status === 'confirmed') {
        throw new HttpError(409, 'Payment is already confirmed for this booking.');
      }
      if (booking.payment_status === 'refunded') {
        throw new HttpError(409, 'Refunded booking cannot be marked paid.');
      }

      const updated = await supabase.update<BookingRow>(
        'bookings',
        `id=eq.${encodeURIComponent(bookingId)}`,
        { payment_status: 'confirmed' },
      );
      return jsonResponse({ booking: updated[0] ?? null });
    }

    const completePayoutMatch = pathname.match(/^\/api\/bookings\/([^/]+)\/complete-payout$/);
    if (completePayoutMatch && method === 'POST') {
      const bookingId = assertUuid(completePayoutMatch[1], 'booking ID');
      const rows = await supabase.select<BookingRow>(
        'bookings',
        `select=*&id=eq.${encodeURIComponent(bookingId)}`,
      );
      const booking = rows[0];
      if (!booking) {
        throw new HttpError(404, 'Booking not found.');
      }
      if (booking.payout_status === 'completed') {
        throw new HttpError(409, 'Payout has already been completed.');
      }
      if (booking.payout_status === 'not_applicable') {
        throw new HttpError(409, 'Payout is not applicable for this booking.');
      }
      if (booking.status !== 'completed' || booking.payment_status !== 'confirmed') {
        throw new HttpError(
          409,
          'Payout can only be completed when the booking is completed and payment is confirmed.',
        );
      }

      const updated = await supabase.update<BookingRow>(
        'bookings',
        `id=eq.${encodeURIComponent(bookingId)}`,
        { payout_status: 'completed' },
      );
      return jsonResponse({ booking: updated[0] ?? null });
    }

    const markRefundedMatch = pathname.match(/^\/api\/bookings\/([^/]+)\/mark-refunded$/);
    if (markRefundedMatch && method === 'POST') {
      const bookingId = assertUuid(markRefundedMatch[1], 'booking ID');
      const rows = await supabase.select<BookingRow>(
        'bookings',
        `select=*&id=eq.${encodeURIComponent(bookingId)}`,
      );
      const booking = rows[0];
      if (!booking) {
        throw new HttpError(404, 'Booking not found.');
      }
      if (booking.refund_status === 'refunded') {
        throw new HttpError(409, 'Booking has already been marked refunded.');
      }
      if (booking.payout_status === 'completed') {
        throw new HttpError(409, 'Cannot mark refunded after assistant payout has been completed.');
      }
      if (booking.payment_status !== 'confirmed' && booking.refund_status !== 'requested') {
        throw new HttpError(
          409,
          'Only bookings with confirmed payment or a requested refund can be marked refunded.',
        );
      }

      const updated = await supabase.update<BookingRow>(
        'bookings',
        `id=eq.${encodeURIComponent(bookingId)}`,
        { refund_status: 'refunded', payment_status: 'refunded' },
      );
      return jsonResponse({ booking: updated[0] ?? null });
    }

    if (pathname === '/api/platform-settings' && method === 'GET') {
      const rows = await supabase.select<PlatformSettingsRow>(
        'platform_settings',
        'select=*&id=eq.1',
      );
      if (!rows[0]) {
        throw new HttpError(404, 'Platform settings not initialized.');
      }
      return jsonResponse({ settings: rows[0] });
    }

    if (pathname === '/api/platform-settings' && method === 'PATCH') {
      const body = await readJsonBody(request);
      const patch: Record<string, unknown> = {};

      const bankName = parseOptionalNonEmptyString(body.bank_name, 'bank_name');
      if (bankName !== undefined) patch.bank_name = bankName;

      const holder = parseOptionalNonEmptyString(body.bank_account_holder, 'bank_account_holder');
      if (holder !== undefined) patch.bank_account_holder = holder;

      const accountNumber = parseOptionalNonEmptyString(body.bank_account_number, 'bank_account_number');
      if (accountNumber !== undefined) patch.bank_account_number = accountNumber;

      const transferNote = parseOptionalNonEmptyString(body.bank_transfer_note, 'bank_transfer_note');
      if (transferNote !== undefined) patch.bank_transfer_note = transferNote;

      const commissionBps = parseOptionalInt(body.commission_rate_bps, 'commission_rate_bps', 0, 10000);
      if (commissionBps !== undefined) patch.commission_rate_bps = commissionBps;

      if (Object.keys(patch).length === 0) {
        throw new HttpError(400, 'Provide at least one platform setting field to update.');
      }

      const updated = await supabase.update<PlatformSettingsRow>(
        'platform_settings',
        'id=eq.1',
        patch,
      );
      return jsonResponse({ settings: updated[0] ?? null });
    }

    return jsonResponse({ error: 'Not found.' }, 404);
  } catch (err) {
    if (err instanceof HttpError) {
      return jsonResponse({ error: err.message }, err.status);
    }
    if (err instanceof SupabaseHttpError) {
      const mappedStatus = err.status >= 400 && err.status < 500 ? err.status : 502;
      return jsonResponse(
        { error: err.message, ...(err.code ? { code: err.code } : {}) },
        mappedStatus,
      );
    }
    return jsonResponse({ error: 'Internal server error.' }, 500);
  }
}
