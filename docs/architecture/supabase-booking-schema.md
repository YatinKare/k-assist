# Supabase Booking Schema (`k-assist-dev`)

Practical reference for building the iOS booking flow in `apps/mobile` against the Supabase backend.

## Overview

- **Project**: `k-assist-dev` (hosted Supabase, `ap-northeast-2` Seoul, free tier)
- **Schema**: `public` — **5 tables** and **5 enums**
  - Enums: `profile_role` (`seeker` | `helper`), `booking_status` (`pending` | `confirmed` | `in_progress` | `completed` | `cancelled` | `declined`), `payment_method` (`bank_transfer` | `toss`), `payment_status` (`pending` | `confirmed` | `failed` | `refunded`), `meeting_mode` (`in_person` | `video` | `chat`)
- **Migrations**:
  - [20261209000000_booking_schema.sql](../../supabase/migrations/20261209000000_booking_schema.sql)
  - [20261209000100_harden_rls_and_guards.sql](../../supabase/migrations/20261209000100_harden_rls_and_guards.sql)
- **Generated Types**: [database.types.ts](../../apps/mobile/src/types/database.types.ts)

## Tables & Relationships

| Table | Purpose | Key Columns |
| --- | --- | --- |
| `profiles` | Seekers and helpers | `id`, `auth_user_id`, `slug`, `role`, `display_name`, `preferred_language`, `languages`, `city`, `area`, `hourly_rate_krw`, `is_active` |
| `services` | Service catalog | `id`, `slug`, `name`, `category`, `description`, `icon_name`, `default_duration_minutes`, `sort_order`, `is_active` |
| `helper_services` | Per-helper service offerings & pricing | `id`, `helper_id`, `service_id`, `price_krw`, `duration_minutes`, `meeting_modes`, `is_active` |
| `helper_availability_slots` | Bookable time windows (`Asia/Seoul`) | `id`, `helper_id`, `starts_at`, `ends_at`, `timezone`, `is_booked` |
| `bookings` | Reservations & payment state | `id`, `reference_code`, `seeker_id`, `helper_id`, `service_id`, `helper_service_id`, `availability_slot_id`, `scheduled_start`, `scheduled_end`, `meeting_mode`, `meeting_location`, `status`, `quoted_price_krw`, `currency`, `payment_method`, `payment_status`, `payment_reference`, `toss_payment_key`, `paid_at`, `cancelled_at` |

```mermaid
erDiagram
  profiles ||--o{ helper_services : "offers (helper_id)"
  services ||--o{ helper_services : "offered via"
  profiles ||--o{ helper_availability_slots : "lists (helper_id)"
  profiles ||--o{ bookings : "books (seeker_id)"
  profiles ||--o{ bookings : "fulfills (helper_id)"
  services ||--o{ bookings : "for"
  helper_services ||--o{ bookings : "pricing"
  helper_availability_slots ||--o{ bookings : "reserves"
```

## Booking & Payment Lifecycle

### Booking Status (`booking_status`)

```text
pending -> confirmed -> in_progress -> completed
   |           |
   +-----------+--> cancelled / declined  (releases slot)
```

- **Insert (`bookings_prepare_insert`)**:
  - Computes `quoted_price_krw` authoritatively on the server from `helper_services.price_krw` (falling back to the helper's `hourly_rate_krw`) for non-privileged callers, and requires the helper to actively offer the selected service.
  - Locks the selected `helper_availability_slots` row (`FOR UPDATE`), verifies `is_booked = false` and matching `helper_id`, and sets `is_booked = true`.
  - Partial unique index `bookings_active_slot_unique` prevents two active bookings from claiming the same `availability_slot_id`.
- **Update (`bookings_handle_update`)**:
  - Immutable after creation: `seeker_id`, `helper_id`, `service_id`, `helper_service_id`, `availability_slot_id`, `scheduled_start`, `scheduled_end`, `meeting_mode`, `quoted_price_krw`, `currency`, `payment_method`, `reference_code`.
  - Terminal states (`cancelled`, `declined`, `completed`) cannot transition back to active states.
  - Seekers may only cancel `pending` or `confirmed` bookings, and may only edit `seeker_notes` or `meeting_location` while `pending`.
  - Helpers may transition status to `confirmed`, `declined`, `in_progress`, `completed`, or `cancelled`.
  - Moving a booking to `cancelled` or `declined` automatically sets `cancelled_at` and resets `helper_availability_slots.is_booked = false`.

### Payment (`payment_method` & `payment_status`)

- **Bank-transfer fallback (`bank_transfer`)**:
  - `payment_status`: `pending` -> `confirmed` (with `failed` and `refunded` also supported).
  - `bookings.reference_code` auto-generates a `KA-XXXXXX` code (for example `KA-SEED01`) used as the bank transfer memo; `payment_reference` records the matched memo.
  - Seekers cannot update `payment_status`, `paid_at`, or `toss_payment_key`. When a helper or privileged role sets `payment_status = 'confirmed'`, `paid_at` is populated automatically.
- **Toss Payments (deferred)**:
  - `payment_method = 'toss'` and `toss_payment_key` are reserved for future integration.

## Auth & RLS Model

- **Public reads (`anon` + `authenticated`)**:
  - Active `services` (`is_active = true`)
  - Active helper `profiles` (`role = 'helper' and is_active = true`)
  - Active `helper_services` (`is_active = true`)
  - `helper_availability_slots` (all rows)
- **User-scoped (`authenticated`)**:
  - `bookings`: visible and updatable only when `seeker_id = current_profile_id()` or `helper_id = current_profile_id()`. Inserts require `seeker_id = current_profile_id()`, `status = 'pending'`, and `payment_status = 'pending'`.
  - `profiles`: users can read and update their own row (`auth_user_id = auth.uid()`, with `role` and identity guarded from user modification); helpers can also read seeker profiles for their bookings.
  - `helper_services` & `helper_availability_slots`: active helpers (`is_current_profile_helper()`) can insert, update, and delete their own rows.
- **Prototype auth bootstrap**:
  - Anonymous sign-in is enabled on `k-assist-dev`. Calling `supabase.auth.signInAnonymously()` creates an `auth.users` row, which fires `on_auth_user_created` -> `handle_new_auth_user()` to insert a `seeker` profile with `id = auth.uid()` and `auth_user_id = auth.uid()`.
  - No login UI is required for the prototype while keeping full RLS enforcement.

## Connecting `apps/mobile`

Configure `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in `apps/mobile/.env` (never commit secrets; see [.env.example](../../.env.example)).

```ts
import { createClient } from '@supabase/supabase-js';
import type { Database } from '../types/database.types';

export const supabase = createClient<Database>(
  process.env.EXPO_PUBLIC_SUPABASE_URL!,
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
);

export async function ensureAnonymousSession() {
  const { data } = await supabase.auth.getSession();
  if (data.session) return data.session;

  const { data: signedIn, error } = await supabase.auth.signInAnonymously();
  if (error) throw error;
  return signedIn.session!;
}
```

### Booking Flow Queries

#### 1. Services home (`services`)

```ts
const { data: services, error } = await supabase
  .from('services')
  .select('id, slug, name, category, description, icon_name, default_duration_minutes')
  .eq('is_active', true)
  .order('sort_order', { ascending: true });
```

#### 2. Helpers offering a selected service (`helper_services` + `profiles`)

```ts
const { data: offerings, error } = await supabase
  .from('helper_services')
  .select(`
    id,
    price_krw,
    duration_minutes,
    meeting_modes,
    notes,
    helper:profiles!helper_services_helper_id_fkey (
      id,
      slug,
      display_name,
      languages,
      city,
      area,
      tagline,
      bio,
      accent_color,
      availability_summary
    )
  `)
  .eq('service_id', selectedServiceId)
  .eq('is_active', true);
```

#### 3. Available time slots for a helper (`helper_availability_slots`)

```ts
const { data: slots, error } = await supabase
  .from('helper_availability_slots')
  .select('id, starts_at, ends_at, timezone')
  .eq('helper_id', selectedHelperId)
  .eq('is_booked', false)
  .gte('starts_at', new Date().toISOString())
  .order('starts_at', { ascending: true });
```

#### 4. Create booking (`bookings` insert)

Pass `seeker_id` (`session.user.id`), `scheduled_start`, `scheduled_end`, and `quoted_price_krw` to satisfy the generated `Insert` type and RLS check; the `before insert` trigger also locks and marks the slot booked.

```ts
const session = await ensureAnonymousSession();

const { data: booking, error } = await supabase
  .from('bookings')
  .insert({
    seeker_id: session.user.id,
    helper_id: selectedHelperId,
    service_id: selectedServiceId,
    helper_service_id: selectedHelperServiceId,
    availability_slot_id: selectedSlot.id,
    scheduled_start: selectedSlot.starts_at,
    scheduled_end: selectedSlot.ends_at,
    quoted_price_krw: selectedOffering.price_krw,
    meeting_mode: selectedMode,
    meeting_location: meetingLocation,
    seeker_notes: seekerNotes,
    payment_method: 'bank_transfer',
  })
  .select('id, reference_code, status, payment_status, scheduled_start, scheduled_end, quoted_price_krw')
  .single();
```

#### 5. "My bookings" list (`bookings` + helper profile & service)

```ts
const { data: myBookings, error } = await supabase
  .from('bookings')
  .select(`
    id,
    reference_code,
    status,
    payment_method,
    payment_status,
    scheduled_start,
    scheduled_end,
    meeting_mode,
    meeting_location,
    quoted_price_krw,
    created_at,
    helper:profiles!bookings_helper_id_fkey (
      id,
      slug,
      display_name,
      area,
      accent_color
    ),
    service:services!bookings_service_id_fkey (
      id,
      slug,
      name,
      icon_name
    )
  `)
  .order('created_at', { ascending: false });
```

## Seed Data & Regeneration Commands

[supabase/seed.sql](../../supabase/seed.sql) is idempotent and seeds:

- **6 services**: `bank`, `phone`, `forms`, `housing`, `university`, `shopping`
- **3 Busan helpers**: `ananya`, `daniel`, `sarah` (map bundled local portraits via `profiles.slug`)
- **1 sample seeker**: `yatin`
- **9 `helper_services` offerings** across the 3 helpers
- **24 `helper_availability_slots`** across Dec 10–16, 2026 KST (`Asia/Seoul`, 8 per helper)
- **2 sample bookings** for `yatin` (`KA-SEED01` confirmed/paid, `KA-SEED02` pending)

Common commands:

```bash
pnpm supabase db push --remote
pnpm supabase db query --remote -f supabase/seed.sql
pnpm -s supabase gen types typescript --remote --schema public > apps/mobile/src/types/database.types.ts
pnpm check:supabase
```
