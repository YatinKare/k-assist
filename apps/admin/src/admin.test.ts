import assert from 'node:assert/strict';
import test from 'node:test';
import { LoginRateLimiter, SESSION_COOKIE_NAME, sha256Hex } from './auth.ts';
import { createAdminHandler } from './index.ts';
import type { SupabaseAdminClient } from './supabaseAdmin.ts';
import type {
  AdminEnv,
  AssistantApplicationRow,
  AssistantChangeRequestRow,
  AssistantPrivateDetailsRow,
  BookingRow,
  HelperServiceRow,
  PlatformSettingsRow,
  ProfileRow,
  ServiceRow,
} from './types.ts';

const UUID_APP_1 = '11111111-1111-4111-8111-111111111111';
const UUID_SVC_BANK = '22222222-2222-4222-8222-222222222221';
const UUID_SVC_PHONE = '22222222-2222-4222-8222-222222222222';
const UUID_SVC_HOUSING = '22222222-2222-4222-8222-222222222223';
const UUID_HELPER_1 = '33333333-3333-4333-8333-333333333331';
const UUID_SEEKER_1 = '44444444-4444-4444-8444-444444444441';
const UUID_HS_1 = '55555555-5555-4555-8555-555555555551';
const UUID_HS_2 = '55555555-5555-4555-8555-555555555552';
const UUID_CR_PROFILE = '66666666-6666-4666-8666-666666666661';
const UUID_CR_AREA = '66666666-6666-4666-8666-666666666662';
const UUID_CR_PAYOUT = '66666666-6666-4666-8666-666666666663';
const UUID_CR_SERVICES = '66666666-6666-4666-8666-666666666664';
const UUID_CR_REJECT = '66666666-6666-4666-8666-666666666665';
const UUID_BOOKING_PENDING = '77777777-7777-4777-8777-777777777771';
const UUID_BOOKING_READY = '77777777-7777-4777-8777-777777777772';
const UUID_BOOKING_REFUND = '77777777-7777-4777-8777-777777777773';

interface MockDb {
  assistant_applications: AssistantApplicationRow[];
  assistant_change_requests: AssistantChangeRequestRow[];
  profiles: ProfileRow[];
  assistant_private_details: AssistantPrivateDetailsRow[];
  services: ServiceRow[];
  helper_services: HelperServiceRow[];
  bookings: BookingRow[];
  platform_settings: PlatformSettingsRow[];
}

function createFixtureDb(): MockDb {
  const nowIso = '2026-12-13T10:00:00.000Z';
  return {
    services: [
      {
        id: UUID_SVC_BANK,
        slug: 'bank',
        name: 'Bank Account Setup',
        category: 'Finance',
        description: 'In-branch support for opening a Korean bank account.',
        icon_name: 'Landmark',
        default_duration_minutes: 60,
        default_hourly_rate_krw: 22000,
        min_hourly_rate_krw: 18000,
        max_hourly_rate_krw: 32000,
        sort_order: 1,
        is_active: true,
      },
      {
        id: UUID_SVC_PHONE,
        slug: 'phone',
        name: 'Phone & SIM Setup',
        category: 'Essentials',
        description: 'Help activating a Korean SIM or mobile plan.',
        icon_name: 'Smartphone',
        default_duration_minutes: 60,
        default_hourly_rate_krw: 18000,
        min_hourly_rate_krw: 15000,
        max_hourly_rate_krw: 28000,
        sort_order: 2,
        is_active: true,
      },
      {
        id: UUID_SVC_HOUSING,
        slug: 'housing',
        name: 'Housing & Lease Help',
        category: 'Housing',
        description: 'Apartment viewings and lease walkthroughs.',
        icon_name: 'Home',
        default_duration_minutes: 60,
        default_hourly_rate_krw: 25000,
        min_hourly_rate_krw: 20000,
        max_hourly_rate_krw: 35000,
        sort_order: 3,
        is_active: false,
      },
    ],
    profiles: [
      {
        id: UUID_HELPER_1,
        auth_user_id: UUID_HELPER_1,
        slug: 'minji-busan',
        role: 'helper',
        display_name: 'Minji Park',
        preferred_language: 'English',
        languages: ['English', 'Korean'],
        country: 'South Korea',
        city: 'Busan',
        area: 'Suyeong-gu',
        tagline: 'Friendly local assistant in Busan',
        bio: 'Helping newcomers settle smoothly in Busan.',
        avatar_url: null,
        accent_color: '#E8DED1',
        hourly_rate_krw: 18000,
        availability_summary: 'Mon-Sat 09:00-18:00',
        is_active: true,
        assistant_status: 'active',
        public_area_lat: 35.1456,
        public_area_lng: 129.1132,
        public_area_label: 'Suyeong-gu, Busan',
        operating_radius_km: 10,
        profile_published_at: nowIso,
        created_at: nowIso,
        updated_at: nowIso,
      },
      {
        id: UUID_SEEKER_1,
        auth_user_id: UUID_SEEKER_1,
        slug: null,
        role: 'seeker',
        display_name: 'Alex Kim',
        preferred_language: 'English',
        languages: ['English'],
        country: 'Canada',
        city: 'Busan',
        area: 'Haeundae-gu',
        tagline: null,
        bio: null,
        avatar_url: null,
        accent_color: null,
        hourly_rate_krw: null,
        availability_summary: null,
        is_active: true,
        assistant_status: 'submitted',
        public_area_lat: null,
        public_area_lng: null,
        public_area_label: null,
        operating_radius_km: null,
        profile_published_at: null,
        created_at: nowIso,
        updated_at: nowIso,
      },
    ],
    assistant_private_details: [
      {
        profile_id: UUID_HELPER_1,
        auth_user_id: UUID_HELPER_1,
        private_korean_address: '부산광역시 수영구 광안로 12',
        base_lat: 35.1511,
        base_lng: 129.1188,
        preferred_contact_method: 'kakaotalk',
        preferred_contact_handle: 'minji_helper_demo',
        payout_bank_name: 'KakaoBank',
        payout_account_holder: 'Minji Park',
        payout_account_number: '3333-01-9998888',
      },
    ],
    assistant_applications: [
      {
        id: UUID_APP_1,
        profile_id: UUID_SEEKER_1,
        auth_user_id: UUID_SEEKER_1,
        status: 'submitted',
        current_step: 3,
        consent_accepted: true,
        consent_accepted_at: nowIso,
        full_name: 'Alex Kim',
        avatar_url: null,
        nationality: 'South Korea',
        contact_email: 'alex.demo@example.test',
        languages: ['English', 'Korean'],
        bio: 'Bilingual student ready to help with banking and telecom visits.',
        private_korean_address: '부산광역시 해운대구 센텀중앙로 55',
        base_lat: 35.1711,
        base_lng: 129.1311,
        public_area_lat: 35.1631,
        public_area_lng: 129.1635,
        public_area_label: 'Haeundae-gu, Busan',
        operating_radius_km: 10,
        preferred_contact_method: 'kakaotalk',
        preferred_contact_handle: 'alex_k_demo',
        selected_services: [
          {
            service_id: UUID_SVC_BANK,
            meeting_modes: ['in_person'],
            notes: 'Available weekday mornings',
            qualifications: 'Former bank intern',
            assigned_hourly_rate_krw: null,
          },
        ],
        weekly_availability: [{ day_of_week: 1, start_minute: 540, end_minute: 1080 }],
        date_exclusions: [],
        payout_bank_name: 'Shinhan Bank',
        payout_account_holder: 'Alex Kim',
        payout_account_number: '110-123-456789',
        reviewer_note: null,
        submitted_at: nowIso,
        reviewed_at: null,
        created_at: nowIso,
        updated_at: nowIso,
      },
    ],
    helper_services: [
      {
        id: UUID_HS_1,
        helper_id: UUID_HELPER_1,
        service_id: UUID_SVC_BANK,
        price_krw: 22000,
        duration_minutes: 60,
        meeting_modes: ['in_person', 'video'],
        notes: null,
        is_active: true,
      },
      {
        id: UUID_HS_2,
        helper_id: UUID_HELPER_1,
        service_id: UUID_SVC_PHONE,
        price_krw: 18000,
        duration_minutes: 60,
        meeting_modes: ['in_person'],
        notes: null,
        is_active: true,
      },
    ],
    assistant_change_requests: [
      {
        id: UUID_CR_PROFILE,
        profile_id: UUID_HELPER_1,
        auth_user_id: UUID_HELPER_1,
        change_type: 'profile',
        explanation: 'Added Japanese language support and updated tagline.',
        previous_data: {
          tagline: 'Friendly local assistant in Busan',
          languages: ['English', 'Korean'],
        },
        proposed_data: {
          tagline: 'Trilingual local assistant in Busan',
          languages: ['English', 'Korean', 'Japanese'],
        },
        status: 'pending',
        reviewer_note: null,
        reviewed_at: null,
        created_at: nowIso,
        updated_at: nowIso,
      },
      {
        id: UUID_CR_AREA,
        profile_id: UUID_HELPER_1,
        auth_user_id: UUID_HELPER_1,
        change_type: 'area',
        explanation: 'Moved closer to Haeundae and expanded radius to 20 km.',
        previous_data: {
          private_korean_address: '부산광역시 수영구 광안로 12',
          base_lat: 35.1511,
          base_lng: 129.1188,
          area: 'Suyeong-gu',
          city: 'Busan',
          public_area_label: 'Suyeong-gu, Busan',
          public_area_lat: 35.1456,
          public_area_lng: 129.1132,
          operating_radius_km: 10,
        },
        proposed_data: {
          private_korean_address: '부산광역시 해운대구 달맞이길 10',
          base_lat: 35.161,
          base_lng: 129.175,
          area: 'Haeundae-gu',
          city: 'Busan',
          public_area_label: 'Haeundae-gu, Busan',
          public_area_lat: 35.1631,
          public_area_lng: 129.1635,
          operating_radius_km: 20,
        },
        status: 'pending',
        reviewer_note: null,
        reviewed_at: null,
        created_at: nowIso,
        updated_at: nowIso,
      },
      {
        id: UUID_CR_PAYOUT,
        profile_id: UUID_HELPER_1,
        auth_user_id: UUID_HELPER_1,
        change_type: 'payout',
        explanation: 'Switched to primary Toss Bank account.',
        previous_data: {
          payout_bank_name: 'KakaoBank',
          payout_account_number: '3333-01-9998888',
        },
        proposed_data: {
          payout_bank_name: 'Toss Bank',
          payout_account_holder: 'Minji Park',
          payout_account_number: '1000-5555-7777',
        },
        status: 'pending',
        reviewer_note: null,
        reviewed_at: null,
        created_at: nowIso,
        updated_at: nowIso,
      },
      {
        id: UUID_CR_SERVICES,
        profile_id: UUID_HELPER_1,
        auth_user_id: UUID_HELPER_1,
        change_type: 'services',
        explanation: 'Adjusting bank rate and removing phone setup.',
        previous_data: {
          services: [
            { service_id: UUID_SVC_BANK, price_krw: 22000, meeting_modes: ['in_person', 'video'] },
            { service_id: UUID_SVC_PHONE, price_krw: 18000, meeting_modes: ['in_person'] },
          ],
        },
        proposed_data: {
          services: [
            { service_id: UUID_SVC_BANK, price_krw: 26000, meeting_modes: ['in_person', 'video'] },
          ],
        },
        status: 'pending',
        reviewer_note: null,
        reviewed_at: null,
        created_at: nowIso,
        updated_at: nowIso,
      },
      {
        id: UUID_CR_REJECT,
        profile_id: UUID_HELPER_1,
        auth_user_id: UUID_HELPER_1,
        change_type: 'profile',
        explanation: 'Trying unverified claim.',
        previous_data: { tagline: 'Friendly local assistant in Busan' },
        proposed_data: { tagline: 'Official government immigration lawyer' },
        status: 'pending',
        reviewer_note: null,
        reviewed_at: null,
        created_at: nowIso,
        updated_at: nowIso,
      },
    ],
    bookings: [
      {
        id: UUID_BOOKING_PENDING,
        reference_code: 'KA-PEND01',
        seeker_id: UUID_SEEKER_1,
        helper_id: UUID_HELPER_1,
        service_id: UUID_SVC_BANK,
        helper_service_id: UUID_HS_1,
        availability_slot_id: null,
        scheduled_start: '2026-12-15T01:00:00.000Z',
        scheduled_end: '2026-12-15T03:00:00.000Z',
        duration_minutes: 120,
        hourly_rate_krw: 22000,
        quoted_price_krw: 44000,
        currency: 'KRW',
        commission_rate_bps: 1500,
        commission_amount_krw: 6600,
        assistant_payout_krw: 37400,
        meeting_mode: 'in_person',
        meeting_location: 'Suyeong Station Exit 1',
        seeker_notes: null,
        status: 'confirmed',
        payment_method: 'bank_transfer',
        payment_status: 'pending',
        payment_reference: null,
        paid_at: null,
        payout_status: 'pending',
        payout_completed_at: null,
        refund_status: 'none',
        refunded_at: null,
        completed_at: null,
        cancelled_at: null,
        cancellation_reason: null,
        created_at: nowIso,
        updated_at: nowIso,
      },
      {
        id: UUID_BOOKING_READY,
        reference_code: 'KA-DONE02',
        seeker_id: UUID_SEEKER_1,
        helper_id: UUID_HELPER_1,
        service_id: UUID_SVC_BANK,
        helper_service_id: UUID_HS_1,
        availability_slot_id: null,
        scheduled_start: '2026-12-12T01:00:00.000Z',
        scheduled_end: '2026-12-12T02:00:00.000Z',
        duration_minutes: 60,
        hourly_rate_krw: 22000,
        quoted_price_krw: 22000,
        currency: 'KRW',
        commission_rate_bps: 1500,
        commission_amount_krw: 3300,
        assistant_payout_krw: 18700,
        meeting_mode: 'in_person',
        meeting_location: 'Centum City',
        seeker_notes: null,
        status: 'completed',
        payment_method: 'bank_transfer',
        payment_status: 'confirmed',
        payment_reference: null,
        paid_at: nowIso,
        payout_status: 'eligible',
        payout_completed_at: null,
        refund_status: 'none',
        refunded_at: null,
        completed_at: nowIso,
        cancelled_at: null,
        cancellation_reason: null,
        created_at: nowIso,
        updated_at: nowIso,
      },
      {
        id: UUID_BOOKING_REFUND,
        reference_code: 'KA-CNCL03',
        seeker_id: UUID_SEEKER_1,
        helper_id: UUID_HELPER_1,
        service_id: UUID_SVC_PHONE,
        helper_service_id: UUID_HS_2,
        availability_slot_id: null,
        scheduled_start: '2026-12-16T04:00:00.000Z',
        scheduled_end: '2026-12-16T05:00:00.000Z',
        duration_minutes: 60,
        hourly_rate_krw: 18000,
        quoted_price_krw: 18000,
        currency: 'KRW',
        commission_rate_bps: 1500,
        commission_amount_krw: 2700,
        assistant_payout_krw: 15300,
        meeting_mode: 'video',
        meeting_location: null,
        seeker_notes: null,
        status: 'cancelled',
        payment_method: 'bank_transfer',
        payment_status: 'confirmed',
        payment_reference: null,
        paid_at: nowIso,
        payout_status: 'not_applicable',
        payout_completed_at: null,
        refund_status: 'requested',
        refunded_at: null,
        completed_at: null,
        cancelled_at: nowIso,
        cancellation_reason: 'Schedule changed',
        created_at: nowIso,
        updated_at: nowIso,
      },
    ],
    platform_settings: [
      {
        id: 1,
        bank_name: 'KB Kookmin Bank',
        bank_account_holder: 'K-Assist Korea (Demo)',
        bank_account_number: '123401-04-567890',
        bank_transfer_note: 'Include your booking code as transfer memo.',
        commission_rate_bps: 1500,
        updated_at: nowIso,
      },
    ],
  };
}

function createMockSupabase(db: MockDb): SupabaseAdminClient {
  function matchesQuery(row: Record<string, unknown>, query?: string): boolean {
    if (!query) return true;
    const params = new URLSearchParams(query);
    for (const [key, val] of params.entries()) {
      if (key === 'select' || key === 'order') continue;
      if (key === 'or') {
        // Supports or=(role.eq.helper,assistant_status.neq.none)
        const inner = val.replace(/^\(/, '').replace(/\)$/, '');
        const clauses = inner.split(',');
        const anyMatch = clauses.some((clause) => {
          const [col, op, expected] = clause.split('.');
          if (op === 'eq') return String(row[col]) === expected;
          if (op === 'neq') return String(row[col]) !== expected;
          return false;
        });
        if (!anyMatch) return false;
        continue;
      }
      if (val.startsWith('eq.')) {
        const expected = val.slice(3);
        const actual = row[key];
        if (typeof actual === 'boolean') {
          if (String(actual) !== expected) return false;
        } else if (String(actual) !== expected) {
          return false;
        }
      }
    }
    return true;
  }

  function hydrateRow(table: string, row: Record<string, unknown>): Record<string, unknown> {
    if (table === 'bookings') {
      const b = row as unknown as BookingRow;
      const seeker = db.profiles.find((p) => p.id === b.seeker_id);
      const helper = db.profiles.find((p) => p.id === b.helper_id);
      const service = db.services.find((s) => s.id === b.service_id);
      return {
        ...b,
        seeker: seeker ? { id: seeker.id, display_name: seeker.display_name } : null,
        helper: helper
          ? { id: helper.id, display_name: helper.display_name, area: helper.area, city: helper.city }
          : null,
        service: service ? { id: service.id, slug: service.slug, name: service.name } : null,
      };
    }
    return { ...row };
  }

  return {
    async select<T>(table: string, query?: string): Promise<T[]> {
      const list = (db as unknown as Record<string, Array<Record<string, unknown>>>)[table] ?? [];
      return list
        .filter((row) => matchesQuery(row, query))
        .map((row) => hydrateRow(table, row) as T);
    },

    async insert<T>(
      table: string,
      body: Record<string, unknown> | Array<Record<string, unknown>>,
      options?: { upsert?: boolean; onConflict?: string },
    ): Promise<T[]> {
      const list = (db as unknown as Record<string, Array<Record<string, unknown>>>)[table];
      const items = Array.isArray(body) ? body : [body];
      const conflictCols = options?.onConflict?.split(',').map((c) => c.trim()) ?? [];
      const results: T[] = [];

      for (const item of items) {
        if (options?.upsert && conflictCols.length > 0) {
          const existing = list.find((row) =>
            conflictCols.every((col) => row[col] === item[col]),
          );
          if (existing) {
            Object.assign(existing, item);
            results.push({ ...existing } as T);
            continue;
          }
        }
        const created = {
          id: item.id ?? crypto.randomUUID(),
          ...item,
        };
        list.push(created);
        results.push({ ...created } as T);
      }
      return results;
    },

    async update<T>(table: string, query: string, body: Record<string, unknown>): Promise<T[]> {
      const list = (db as unknown as Record<string, Array<Record<string, unknown>>>)[table];
      const updated: T[] = [];
      for (const row of list) {
        if (matchesQuery(row, query)) {
          Object.assign(row, body);
          // Emulate key DB triggers for booking verification / payout / refund timestamps
          if (table === 'bookings') {
            if (body.payment_status === 'confirmed' && !row.paid_at) {
              row.paid_at = '2026-12-13T12:00:00.000Z';
              if (row.status === 'completed' && row.payout_status === 'pending') {
                row.payout_status = 'eligible';
              }
            }
            if (body.payout_status === 'completed' && !row.payout_completed_at) {
              row.payout_completed_at = '2026-12-13T12:00:00.000Z';
            }
            if (body.refund_status === 'refunded' && !row.refunded_at) {
              row.refunded_at = '2026-12-13T12:00:00.000Z';
            }
          }
          updated.push({ ...row } as T);
        }
      }
      return updated;
    },

    async delete(table: string, query: string): Promise<void> {
      const list = (db as unknown as Record<string, Array<Record<string, unknown>>>)[table];
      for (let i = list.length - 1; i >= 0; i -= 1) {
        if (matchesQuery(list[i], query)) {
          list.splice(i, 1);
        }
      }
    },

    async downloadStorageObject(bucket: string, path: string) {
      const store = (db as unknown as { storage?: Map<string, { bytes: Uint8Array; contentType: string }> }).storage;
      const entry = store?.get(`${bucket}/${path}`);
      if (!entry) {
        throw new Error(`Storage object not found: ${bucket}/${path}`);
      }
      return { bytes: entry.bytes.buffer.slice(0) as ArrayBuffer, contentType: entry.contentType };
    },

    async uploadStorageObject(bucket: string, path: string, bytes: ArrayBuffer, contentType: string) {
      const container = db as unknown as { storage?: Map<string, { bytes: Uint8Array; contentType: string }> };
      if (!container.storage) container.storage = new Map();
      container.storage.set(`${bucket}/${path}`, { bytes: new Uint8Array(bytes), contentType });
      return {
        publicUrl: `https://example.supabase.co/storage/v1/object/public/${bucket}/${path}`,
      };
    },

    async deleteStorageObject(bucket: string, path: string) {
      const store = (db as unknown as { storage?: Map<string, { bytes: Uint8Array; contentType: string }> }).storage;
      store?.delete(`${bucket}/${path}`);
    },
  };
}

function createValidEnv(overrides?: Partial<AdminEnv>): AdminEnv {
  return {
    ADMIN_USERNAME: 'admin-ops',
    ADMIN_PASSWORD: 'test-only-password-9876',
    ADMIN_SESSION_SECRET: 'test-only-hmac-session-secret-0123456789',
    SUPABASE_URL: 'https://example-project.supabase.co',
    SUPABASE_SERVICE_ROLE_KEY: 'test-only-service-role-key',
    ...overrides,
  };
}

async function loginAndGetCookie(
  handler: ReturnType<typeof createAdminHandler>,
  env: AdminEnv,
  url = 'https://kassist-admin.yatinkare.com/api/auth/login',
  creds = { username: env.ADMIN_USERNAME ?? 'admin-ops', password: env.ADMIN_PASSWORD ?? 'test-only-password-9876' },
): Promise<{ res: Response; cookie: string }> {
  const res = await handler(
    new Request(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'fetch',
        'CF-Connecting-IP': '203.0.113.10',
      },
      body: JSON.stringify(creds),
    }),
    env,
  );
  const setCookie = res.headers.get('Set-Cookie') ?? '';
  const cookiePair = setCookie.split(';')[0] ?? '';
  return { res, cookie: cookiePair };
}

test('fail-closed: missing required env vars returns 503 on HTML and API endpoints', async () => {
  const handler = createAdminHandler({ createSupabase: () => createMockSupabase(createFixtureDb()) });
  const incompleteEnvs: AdminEnv[] = [
    {},
    createValidEnv({ ADMIN_USERNAME: '' }),
    createValidEnv({ ADMIN_PASSWORD: '', ADMIN_PASSWORD_SHA256: '' }),
    createValidEnv({ ADMIN_PASSWORD: '', ADMIN_PASSWORD_SHA256: 'not-valid-hex' }),
    createValidEnv({ ADMIN_SESSION_SECRET: '' }),
    createValidEnv({ SUPABASE_URL: 'not-a-url' }),
    createValidEnv({ SUPABASE_SERVICE_ROLE_KEY: '' }),
  ];

  for (const env of incompleteEnvs) {
    const htmlRes = await handler(new Request('https://kassist-admin.yatinkare.com/'), env);
    assert.equal(htmlRes.status, 503);

    const loginRes = await handler(
      new Request('https://kassist-admin.yatinkare.com/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'fetch' },
        body: JSON.stringify({ username: 'admin-ops', password: '' }),
      }),
      env,
    );
    assert.equal(loginRes.status, 503);

    const apiRes = await handler(new Request('https://kassist-admin.yatinkare.com/api/applications'), env);
    assert.equal(apiRes.status, 503);

    const healthRes = await handler(new Request('https://kassist-admin.yatinkare.com/healthz'), env);
    assert.equal(healthRes.status, 200);
    const healthJson = (await healthRes.json()) as { ok: boolean; configured: boolean };
    assert.equal(healthJson.ok, true);
    assert.equal(healthJson.configured, false);
  }
});

test('constant-time login supports ADMIN_PASSWORD and ADMIN_PASSWORD_SHA256 + secure cookie flags', async () => {
  const db = createFixtureDb();
  const handler = createAdminHandler({ createSupabase: () => createMockSupabase(db) });

  // 1. Plaintext password mode on HTTPS -> Secure flag present
  const envPlain = createValidEnv();
  const badRes = await handler(
    new Request('https://kassist-admin.yatinkare.com/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'fetch' },
      body: JSON.stringify({ username: 'admin-ops', password: 'wrong-password' }),
    }),
    envPlain,
  );
  assert.equal(badRes.status, 401);
  assert.equal(badRes.headers.get('Set-Cookie'), null);

  const okHttps = await handler(
    new Request('https://kassist-admin.yatinkare.com/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'fetch' },
      body: JSON.stringify({ username: 'admin-ops', password: 'test-only-password-9876' }),
    }),
    envPlain,
  );
  assert.equal(okHttps.status, 200);
  const httpsCookie = okHttps.headers.get('Set-Cookie') ?? '';
  assert.match(httpsCookie, new RegExp(`^${SESSION_COOKIE_NAME}=`));
  assert.match(httpsCookie, /HttpOnly/);
  assert.match(httpsCookie, /SameSite=Strict/);
  assert.match(httpsCookie, /Max-Age=43200/);
  assert.match(httpsCookie, /Secure/);

  // 2. Local http://127.0.0.1 omits Secure flag for local dev testing
  const okLocal = await handler(
    new Request('http://127.0.0.1:8787/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'fetch' },
      body: JSON.stringify({ username: 'admin-ops', password: 'test-only-password-9876' }),
    }),
    envPlain,
  );
  assert.equal(okLocal.status, 200);
  const localCookie = okLocal.headers.get('Set-Cookie') ?? '';
  assert.match(localCookie, /HttpOnly/);
  assert.doesNotMatch(localCookie, /;\s*Secure/);

  // 3. SHA-256 hashed password mode
  const sha = await sha256Hex('hashed-pass-fixture-42');
  const envSha = createValidEnv({ ADMIN_PASSWORD: undefined, ADMIN_PASSWORD_SHA256: sha });
  const shaFail = await handler(
    new Request('https://kassist-admin.yatinkare.com/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'fetch' },
      body: JSON.stringify({ username: 'admin-ops', password: 'hashed-pass-fixture-43' }),
    }),
    envSha,
  );
  assert.equal(shaFail.status, 401);

  const shaOk = await handler(
    new Request('https://kassist-admin.yatinkare.com/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'fetch' },
      body: JSON.stringify({ username: 'admin-ops', password: 'hashed-pass-fixture-42' }),
    }),
    envSha,
  );
  assert.equal(shaOk.status, 200);
});

test('HMAC session verification rejects tampered, wrong-secret, and expired cookies', async () => {
  let nowMs = Date.parse('2026-12-13T12:00:00.000Z');
  const handler = createAdminHandler({
    now: () => nowMs,
    createSupabase: () => createMockSupabase(createFixtureDb()),
  });
  const env = createValidEnv();

  // Unauthenticated / shows login form only, never dashboard markup
  const unauthHtml = await (await handler(new Request('https://kassist-admin.yatinkare.com/'), env)).text();
  assert.match(unauthHtml, /Administrator sign in/);
  assert.doesNotMatch(unauthHtml, /Bookings &amp; Payments/);

  const { cookie } = await loginAndGetCookie(handler, env);
  const authHtml = await (
    await handler(
      new Request('https://kassist-admin.yatinkare.com/', { headers: { Cookie: cookie } }),
      env,
    )
  ).text();
  assert.match(authHtml, /K-Assist Admin Console/);
  assert.match(authHtml, /Bookings &amp; Payments/);

  // Tamper with payload character
  const [name, token] = cookie.split('=');
  const [payload, sig] = token.split('.');
  const tamperedPayload = (payload[0] === 'A' ? 'B' : 'A') + payload.slice(1);
  const tamperedRes = await handler(
    new Request('https://kassist-admin.yatinkare.com/api/services', {
      headers: { Cookie: `${name}=${tamperedPayload}.${sig}` },
    }),
    env,
  );
  assert.equal(tamperedRes.status, 401);

  // Tamper with signature
  const tamperedSig = (sig[0] === 'A' ? 'B' : 'A') + sig.slice(1);
  const badSigRes = await handler(
    new Request('https://kassist-admin.yatinkare.com/api/services', {
      headers: { Cookie: `${name}=${payload}.${tamperedSig}` },
    }),
    env,
  );
  assert.equal(badSigRes.status, 401);

  // Rotate session secret invalidates cookie
  const rotatedEnv = createValidEnv({ ADMIN_SESSION_SECRET: 'different-secret-after-rotation-999' });
  const rotatedRes = await handler(
    new Request('https://kassist-admin.yatinkare.com/api/services', {
      headers: { Cookie: cookie },
    }),
    rotatedEnv,
  );
  assert.equal(rotatedRes.status, 401);

  // Advance clock past 12-hour expiry
  nowMs += 43_201 * 1000;
  const expiredRes = await handler(
    new Request('https://kassist-admin.yatinkare.com/api/services', {
      headers: { Cookie: cookie },
    }),
    env,
  );
  assert.equal(expiredRes.status, 401);
});

test('login rate limiting returns 429 with Retry-After after 5 failed attempts per IP', async () => {
  let nowMs = Date.parse('2026-12-13T12:00:00.000Z');
  const rateLimiter = new LoginRateLimiter();
  const handler = createAdminHandler({
    now: () => nowMs,
    rateLimiter,
    createSupabase: () => createMockSupabase(createFixtureDb()),
  });
  const env = createValidEnv();

  for (let i = 0; i < 5; i += 1) {
    const res = await handler(
      new Request('https://kassist-admin.yatinkare.com/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'fetch',
          'CF-Connecting-IP': '198.51.100.7',
        },
        body: JSON.stringify({ username: 'admin-ops', password: 'wrong' }),
      }),
      env,
    );
    assert.equal(res.status, 401);
  }

  // 6th attempt within window is rate-limited even with correct password
  const blocked = await handler(
    new Request('https://kassist-admin.yatinkare.com/api/auth/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'fetch',
        'CF-Connecting-IP': '198.51.100.7',
      },
      body: JSON.stringify({ username: 'admin-ops', password: 'test-only-password-9876' }),
    }),
    env,
  );
  assert.equal(blocked.status, 429);
  const retryAfter = Number(blocked.headers.get('Retry-After'));
  assert.ok(Number.isFinite(retryAfter) && retryAfter > 0 && retryAfter <= 900);

  // Another IP is NOT blocked
  const otherIp = await handler(
    new Request('https://kassist-admin.yatinkare.com/api/auth/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'fetch',
        'CF-Connecting-IP': '198.51.100.8',
      },
      body: JSON.stringify({ username: 'admin-ops', password: 'test-only-password-9876' }),
    }),
    env,
  );
  assert.equal(otherIp.status, 200);

  // After 15 minutes pass, first IP is allowed again
  nowMs += 15 * 60 * 1000 + 1000;
  const unblocked = await handler(
    new Request('https://kassist-admin.yatinkare.com/api/auth/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'fetch',
        'CF-Connecting-IP': '198.51.100.7',
      },
      body: JSON.stringify({ username: 'admin-ops', password: 'test-only-password-9876' }),
    }),
    env,
  );
  assert.equal(unblocked.status, 200);
});

test('all protected /api/* endpoints return 401 when unauthenticated', async () => {
  const handler = createAdminHandler({ createSupabase: () => createMockSupabase(createFixtureDb()) });
  const env = createValidEnv();

  const endpoints: Array<[string, string]> = [
    ['GET', '/api/applications'],
    ['POST', `/api/applications/${UUID_APP_1}/review`],
    ['GET', '/api/change-requests'],
    ['POST', `/api/change-requests/${UUID_CR_PROFILE}/review`],
    ['GET', '/api/assistants'],
    ['PATCH', `/api/assistants/${UUID_HELPER_1}/status`],
    ['PATCH', `/api/assistants/${UUID_HELPER_1}/services/${UUID_SVC_BANK}`],
    ['GET', '/api/services'],
    ['POST', '/api/services'],
    ['PATCH', `/api/services/${UUID_SVC_BANK}`],
    ['GET', '/api/bookings'],
    ['POST', `/api/bookings/${UUID_BOOKING_PENDING}/verify-payment`],
    ['POST', `/api/bookings/${UUID_BOOKING_READY}/complete-payout`],
    ['POST', `/api/bookings/${UUID_BOOKING_REFUND}/mark-refunded`],
    ['GET', '/api/platform-settings'],
    ['PATCH', '/api/platform-settings'],
  ];

  for (const [method, path] of endpoints) {
    const res = await handler(
      new Request(`https://kassist-admin.yatinkare.com${path}`, {
        method,
        headers: { 'X-Requested-With': 'fetch', 'Content-Type': 'application/json' },
        body: method === 'GET' ? undefined : '{}',
      }),
      env,
    );
    assert.equal(res.status, 401, `Expected 401 for ${method} ${path}, got ${res.status}`);
  }
});

test('CSRF check blocks state-changing requests without fetch header/same-origin Origin or with cross-origin Origin', async () => {
  const handler = createAdminHandler({ createSupabase: () => createMockSupabase(createFixtureDb()) });
  const env = createValidEnv();
  const { cookie } = await loginAndGetCookie(handler, env);

  // Missing X-Requested-With and Origin -> 403
  const missingBoth = await handler(
    new Request(`https://kassist-admin.yatinkare.com/api/bookings/${UUID_BOOKING_PENDING}/verify-payment`, {
      method: 'POST',
      headers: { Cookie: cookie, 'Content-Type': 'application/json' },
      body: '{}',
    }),
    env,
  );
  assert.equal(missingBoth.status, 403);

  // Cross-origin Origin -> 403 even with X-Requested-With
  const crossOrigin = await handler(
    new Request(`https://kassist-admin.yatinkare.com/api/bookings/${UUID_BOOKING_PENDING}/verify-payment`, {
      method: 'POST',
      headers: {
        Cookie: cookie,
        Origin: 'https://evil.example',
        'X-Requested-With': 'fetch',
        'Content-Type': 'application/json',
      },
      body: '{}',
    }),
    env,
  );
  assert.equal(crossOrigin.status, 403);

  // Same-origin Origin passes
  const sameOrigin = await handler(
    new Request(`https://kassist-admin.yatinkare.com/api/bookings/${UUID_BOOKING_PENDING}/verify-payment`, {
      method: 'POST',
      headers: {
        Cookie: cookie,
        Origin: 'https://kassist-admin.yatinkare.com',
        'Content-Type': 'application/json',
      },
      body: '{}',
    }),
    env,
  );
  assert.equal(sameOrigin.status, 200);
});

test('application review enforces reviewer_note for changes_requested and merges assigned_hourly_rate_krw on approval', async () => {
  const db = createFixtureDb();
  const handler = createAdminHandler({ createSupabase: () => createMockSupabase(db) });
  const env = createValidEnv();
  const { cookie } = await loginAndGetCookie(handler, env);

  // changes_requested without note -> 400
  const missingNote = await handler(
    new Request(`https://kassist-admin.yatinkare.com/api/applications/${UUID_APP_1}/review`, {
      method: 'POST',
      headers: { Cookie: cookie, 'X-Requested-With': 'fetch', 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'changes_requested', reviewer_note: '   ' }),
    }),
    env,
  );
  assert.equal(missingNote.status, 400);

  // approve with rate override
  const approveRes = await handler(
    new Request(`https://kassist-admin.yatinkare.com/api/applications/${UUID_APP_1}/review`, {
      method: 'POST',
      headers: { Cookie: cookie, 'X-Requested-With': 'fetch', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'approved',
        reviewer_note: 'Verified in KakaoTalk interview.',
        service_rates: { [UUID_SVC_BANK]: 24000 },
      }),
    }),
    env,
  );
  assert.equal(approveRes.status, 200);
  const app = db.assistant_applications[0];
  assert.equal(app.status, 'approved');
  assert.equal(app.reviewer_note, 'Verified in KakaoTalk interview.');
  assert.equal(app.selected_services[0].assigned_hourly_rate_krw, 24000);
  assert.ok(app.reviewed_at);
});

test('change-request approval applies profile, area, payout, and services updates; reject leaves live profile untouched', async () => {
  const db = createFixtureDb();
  const handler = createAdminHandler({ createSupabase: () => createMockSupabase(db) });
  const env = createValidEnv();
  const { cookie } = await loginAndGetCookie(handler, env);

  const postReview = (id: string, body: unknown) =>
    handler(
      new Request(`https://kassist-admin.yatinkare.com/api/change-requests/${id}/review`, {
        method: 'POST',
        headers: { Cookie: cookie, 'X-Requested-With': 'fetch', 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
      env,
    );

  // 1. Reject unverified profile claim -> live profile stays untouched
  const rejectRes = await postReview(UUID_CR_REJECT, {
    action: 'rejected',
    reviewer_note: 'Cannot claim government title.',
  });
  assert.equal(rejectRes.status, 200);
  assert.equal(db.profiles[0].tagline, 'Friendly local assistant in Busan');
  assert.equal(db.assistant_change_requests.find((r) => r.id === UUID_CR_REJECT)?.status, 'rejected');

  // 2. Approve profile change
  const profileRes = await postReview(UUID_CR_PROFILE, { action: 'approved' });
  assert.equal(profileRes.status, 200);
  assert.equal(db.profiles[0].tagline, 'Trilingual local assistant in Busan');
  assert.deepEqual(db.profiles[0].languages, ['English', 'Korean', 'Japanese']);

  // Re-approving same request returns 409
  const duplicateApprove = await postReview(UUID_CR_PROFILE, { action: 'approved' });
  assert.equal(duplicateApprove.status, 409);

  // 3. Approve area change -> updates both profiles & assistant_private_details
  const areaRes = await postReview(UUID_CR_AREA, { action: 'approved' });
  assert.equal(areaRes.status, 200);
  assert.equal(db.profiles[0].public_area_label, 'Haeundae-gu, Busan');
  assert.equal(db.profiles[0].operating_radius_km, 20);
  assert.equal(db.assistant_private_details[0].private_korean_address, '부산광역시 해운대구 달맞이길 10');
  assert.equal(db.assistant_private_details[0].base_lat, 35.161);

  // 4. Approve payout change -> updates assistant_private_details
  const payoutRes = await postReview(UUID_CR_PAYOUT, { action: 'approved' });
  assert.equal(payoutRes.status, 200);
  assert.equal(db.assistant_private_details[0].payout_bank_name, 'Toss Bank');
  assert.equal(db.assistant_private_details[0].payout_account_number, '1000-5555-7777');

  // 5. Approve services change -> updates bank rate to 26000, deactivates removed phone service, syncs profile min hourly_rate_krw
  const servicesRes = await postReview(UUID_CR_SERVICES, { action: 'approved' });
  assert.equal(servicesRes.status, 200);
  const bankHs = db.helper_services.find((h) => h.service_id === UUID_SVC_BANK);
  const phoneHs = db.helper_services.find((h) => h.service_id === UUID_SVC_PHONE);
  assert.equal(bankHs?.price_krw, 26000);
  assert.equal(bankHs?.is_active, true);
  assert.equal(phoneHs?.is_active, false);
  assert.equal(db.profiles[0].hourly_rate_krw, 26000);
});

test('assistants status toggle, per-service rate override, and services CRUD validation', async () => {
  const db = createFixtureDb();
  const handler = createAdminHandler({ createSupabase: () => createMockSupabase(db) });
  const env = createValidEnv();
  const { cookie } = await loginAndGetCookie(handler, env);

  // Suspend then re-activate assistant
  const suspendRes = await handler(
    new Request(`https://kassist-admin.yatinkare.com/api/assistants/${UUID_HELPER_1}/status`, {
      method: 'PATCH',
      headers: { Cookie: cookie, 'X-Requested-With': 'fetch', 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'suspend' }),
    }),
    env,
  );
  assert.equal(suspendRes.status, 200);
  assert.equal(db.profiles[0].is_active, false);
  assert.equal(db.profiles[0].assistant_status, 'suspended');

  const activateRes = await handler(
    new Request(`https://kassist-admin.yatinkare.com/api/assistants/${UUID_HELPER_1}/status`, {
      method: 'PATCH',
      headers: { Cookie: cookie, 'X-Requested-With': 'fetch', 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'activate' }),
    }),
    env,
  );
  assert.equal(activateRes.status, 200);
  assert.equal(db.profiles[0].is_active, true);
  assert.equal(db.profiles[0].assistant_status, 'active');

  // Override per-assistant service hourly rate -> recomputes profile hourly_rate_krw
  const rateRes = await handler(
    new Request(
      `https://kassist-admin.yatinkare.com/api/assistants/${UUID_HELPER_1}/services/${UUID_SVC_PHONE}`,
      {
        method: 'PATCH',
        headers: { Cookie: cookie, 'X-Requested-With': 'fetch', 'Content-Type': 'application/json' },
        body: JSON.stringify({ price_krw: 16500 }),
      },
    ),
    env,
  );
  assert.equal(rateRes.status, 200);
  assert.equal(db.helper_services.find((h) => h.service_id === UUID_SVC_PHONE)?.price_krw, 16500);
  assert.equal(db.profiles[0].hourly_rate_krw, 16500);

  // Create service validation: max < min rejected
  const invalidService = await handler(
    new Request('https://kassist-admin.yatinkare.com/api/services', {
      method: 'POST',
      headers: { Cookie: cookie, 'X-Requested-With': 'fetch', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Hospital Companion',
        slug: 'hospital-companion',
        category: 'Health',
        description: 'Clinic translation support.',
        icon_name: 'HeartPulse',
        default_hourly_rate_krw: 25000,
        min_hourly_rate_krw: 30000,
        max_hourly_rate_krw: 20000,
      }),
    }),
    env,
  );
  assert.equal(invalidService.status, 400);

  // Valid create service
  const createdService = await handler(
    new Request('https://kassist-admin.yatinkare.com/api/services', {
      method: 'POST',
      headers: { Cookie: cookie, 'X-Requested-With': 'fetch', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Hospital Companion',
        slug: 'hospital-companion',
        category: 'Health',
        description: 'Clinic translation support.',
        icon_name: 'HeartPulse',
        default_hourly_rate_krw: 25000,
        min_hourly_rate_krw: 20000,
        max_hourly_rate_krw: 35000,
        sort_order: 7,
      }),
    }),
    env,
  );
  assert.equal(createdService.status, 201);
  assert.equal(db.services.length, 4);
});

test('booking payment verification, payout gating, refund marking, and bank settings validation', async () => {
  const db = createFixtureDb();
  const handler = createAdminHandler({ createSupabase: () => createMockSupabase(db) });
  const env = createValidEnv();
  const { cookie } = await loginAndGetCookie(handler, env);

  // GET /api/bookings includes assistant payout details
  const listRes = await handler(
    new Request('https://kassist-admin.yatinkare.com/api/bookings', { headers: { Cookie: cookie } }),
    env,
  );
  assert.equal(listRes.status, 200);
  const listJson = (await listRes.json()) as { bookings: Array<{ assistant_payout_details: { payout_bank_name: string } | null }> };
  assert.equal(listJson.bookings[0].assistant_payout_details?.payout_bank_name, 'KakaoBank');

  // Cannot complete payout before booking is completed and payment confirmed -> 409
  const blockedPayout = await handler(
    new Request(`https://kassist-admin.yatinkare.com/api/bookings/${UUID_BOOKING_PENDING}/complete-payout`, {
      method: 'POST',
      headers: { Cookie: cookie, 'X-Requested-With': 'fetch', 'Content-Type': 'application/json' },
      body: '{}',
    }),
    env,
  );
  assert.equal(blockedPayout.status, 409);

  // Cannot mark unpaid booking refunded -> 409
  const blockedRefund = await handler(
    new Request(`https://kassist-admin.yatinkare.com/api/bookings/${UUID_BOOKING_PENDING}/mark-refunded`, {
      method: 'POST',
      headers: { Cookie: cookie, 'X-Requested-With': 'fetch', 'Content-Type': 'application/json' },
      body: '{}',
    }),
    env,
  );
  assert.equal(blockedRefund.status, 409);

  // Verify payment on pending booking -> confirmed
  const verifyRes = await handler(
    new Request(`https://kassist-admin.yatinkare.com/api/bookings/${UUID_BOOKING_PENDING}/verify-payment`, {
      method: 'POST',
      headers: { Cookie: cookie, 'X-Requested-With': 'fetch', 'Content-Type': 'application/json' },
      body: '{}',
    }),
    env,
  );
  assert.equal(verifyRes.status, 200);
  assert.equal(db.bookings[0].payment_status, 'confirmed');

  // Complete payout on completed + paid booking -> completed
  const payoutRes = await handler(
    new Request(`https://kassist-admin.yatinkare.com/api/bookings/${UUID_BOOKING_READY}/complete-payout`, {
      method: 'POST',
      headers: { Cookie: cookie, 'X-Requested-With': 'fetch', 'Content-Type': 'application/json' },
      body: '{}',
    }),
    env,
  );
  assert.equal(payoutRes.status, 200);
  assert.equal(db.bookings[1].payout_status, 'completed');

  // Cannot refund after payout completed -> 409
  const refundAfterPayout = await handler(
    new Request(`https://kassist-admin.yatinkare.com/api/bookings/${UUID_BOOKING_READY}/mark-refunded`, {
      method: 'POST',
      headers: { Cookie: cookie, 'X-Requested-With': 'fetch', 'Content-Type': 'application/json' },
      body: '{}',
    }),
    env,
  );
  assert.equal(refundAfterPayout.status, 409);

  // Mark refunded on cancelled + confirmed-payment booking -> refunded
  const refundRes = await handler(
    new Request(`https://kassist-admin.yatinkare.com/api/bookings/${UUID_BOOKING_REFUND}/mark-refunded`, {
      method: 'POST',
      headers: { Cookie: cookie, 'X-Requested-With': 'fetch', 'Content-Type': 'application/json' },
      body: '{}',
    }),
    env,
  );
  assert.equal(refundRes.status, 200);
  assert.equal(db.bookings[2].refund_status, 'refunded');
  assert.equal(db.bookings[2].payment_status, 'refunded');

  // Bank settings validation & update
  const badBps = await handler(
    new Request('https://kassist-admin.yatinkare.com/api/platform-settings', {
      method: 'PATCH',
      headers: { Cookie: cookie, 'X-Requested-With': 'fetch', 'Content-Type': 'application/json' },
      body: JSON.stringify({ commission_rate_bps: 12000 }),
    }),
    env,
  );
  assert.equal(badBps.status, 400);

  const okSettings = await handler(
    new Request('https://kassist-admin.yatinkare.com/api/platform-settings', {
      method: 'PATCH',
      headers: { Cookie: cookie, 'X-Requested-With': 'fetch', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        bank_name: 'Woori Bank',
        bank_account_holder: 'K-Assist Operations',
        bank_account_number: '1002-555-888999',
        commission_rate_bps: 1500,
      }),
    }),
    env,
  );
  assert.equal(okSettings.status, 200);
  assert.equal(db.platform_settings[0].bank_name, 'Woori Bank');
  assert.equal(db.platform_settings[0].bank_account_number, '1002-555-888999');
});

test('private avatar preview enforces admin auth/validation and profile change approval promotes photo safely', async () => {
  const db = createFixtureDb();
  const helper = db.profiles.find((p) => p.assistant_status === 'active')!;
  const prevPublicUrl = `https://example.supabase.co/storage/v1/object/public/assistant-avatars/${helper.id}/avatar-old.jpg`;
  helper.avatar_url = prevPublicUrl;

  const privatePath = `${helper.auth_user_id}/headshot-1734123456789-new12345.jpg`;
  const privateRef = `private-avatar:${privatePath}`;
  const storage = new Map<string, { bytes: Uint8Array; contentType: string }>([
    [`assistant-avatars/${helper.id}/avatar-old.jpg`, { bytes: new Uint8Array([1, 2, 3]), contentType: 'image/jpeg' }],
    [`assistant-avatars-private/${privatePath}`, { bytes: new Uint8Array([9, 8, 7, 6]), contentType: 'image/jpeg' }],
  ]);
  (db as unknown as { storage: typeof storage }).storage = storage;

  const changeReqId = '88888888-8888-4888-8888-888888888888';
  db.assistant_change_requests.push({
    id: changeReqId,
    profile_id: helper.id,
    auth_user_id: helper.auth_user_id!,
    change_type: 'profile',
    status: 'pending',
    previous_data: { avatar_url: prevPublicUrl },
    proposed_data: { avatar_url: privateRef },
    explanation: 'Updated clearer headshot',
    reviewer_note: null,
    reviewed_at: null,
    created_at: '2026-12-13T10:00:00.000Z',
    updated_at: '2026-12-13T10:00:00.000Z',
  });

  const env = createValidEnv();
  const handler = createAdminHandler({
    now: () => 1_765_600_000_000,
    createSupabase: () => createMockSupabase(db),
  });

  // 1. Guest / unauthenticated request to /api/avatar-preview must fail 401
  const unauthRes = await handler(
    new Request(`https://kassist-admin.yatinkare.com/api/avatar-preview?ref=${encodeURIComponent(privateRef)}`),
    env,
  );
  assert.equal(unauthRes.status, 401);

  const { cookie } = await loginAndGetCookie(handler, env);

  // 2. Traversal / invalid ref must fail 400
  const badRefRes = await handler(
    new Request('https://kassist-admin.yatinkare.com/api/avatar-preview?ref=private-avatar:../secret.jpg', {
      headers: { Cookie: cookie },
    }),
    env,
  );
  assert.equal(badRefRes.status, 400);

  // 3. Authenticated admin can preview private applicant/change headshot with no-store
  const okPreview = await handler(
    new Request(`https://kassist-admin.yatinkare.com/api/avatar-preview?ref=${encodeURIComponent(privateRef)}`, {
      headers: { Cookie: cookie },
    }),
    env,
  );
  assert.equal(okPreview.status, 200);
  assert.equal(okPreview.headers.get('Content-Type'), 'image/jpeg');
  assert.equal(okPreview.headers.get('Cache-Control'), 'private, no-store');
  assert.deepEqual(new Uint8Array(await okPreview.arrayBuffer()), new Uint8Array([9, 8, 7, 6]));

  // 4. Rejecting a cross-user avatar ref leaves previous approved photo active
  const badCrId = '99999999-9999-4999-8999-999999999999';
  db.assistant_change_requests.push({
    id: badCrId,
    profile_id: helper.id,
    auth_user_id: helper.auth_user_id!,
    change_type: 'profile',
    status: 'pending',
    previous_data: { avatar_url: prevPublicUrl },
    proposed_data: { avatar_url: 'private-avatar:aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/headshot-1-stolen.jpg' },
    explanation: 'Attempted cross-user ref',
    reviewer_note: null,
    reviewed_at: null,
    created_at: '2026-12-13T10:01:00.000Z',
    updated_at: '2026-12-13T10:01:00.000Z',
  });
  const badApprove = await handler(
    new Request(`https://kassist-admin.yatinkare.com/api/change-requests/${badCrId}/review`, {
      method: 'POST',
      headers: { Cookie: cookie, 'X-Requested-With': 'fetch', 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'approved' }),
    }),
    env,
  );
  assert.equal(badApprove.status, 400);
  assert.equal(helper.avatar_url, prevPublicUrl);

  // 5. Approving valid change request promotes new headshot to public bucket & cleans up old one
  const okApprove = await handler(
    new Request(`https://kassist-admin.yatinkare.com/api/change-requests/${changeReqId}/review`, {
      method: 'POST',
      headers: { Cookie: cookie, 'X-Requested-With': 'fetch', 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'approved' }),
    }),
    env,
  );
  assert.equal(okApprove.status, 200);
  assert.ok(helper.avatar_url?.includes(`/storage/v1/object/public/assistant-avatars/${helper.id}/avatar-`));
  assert.equal(storage.has(`assistant-avatars/${helper.id}/avatar-old.jpg`), false);
  assert.equal(storage.has(`assistant-avatars-private/${privatePath}`), false);
});

test('rendered login and dashboard HTML contain syntactically valid inline JavaScript', async () => {
  const { renderLoginHtml, renderDashboardHtml } = await import('./ui.ts');
  for (const [label, html] of [
    ['login', renderLoginHtml()],
    ['dashboard', renderDashboardHtml('admin')],
  ] as const) {
    const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
    assert.ok(scripts.length > 0, `${label} should include an inline script`);
    for (const match of scripts) {
      assert.doesNotThrow(() => new Function(match[1]), `${label} inline script must parse cleanly`);
    }
  }
});
