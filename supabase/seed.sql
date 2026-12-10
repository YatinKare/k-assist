-- Idempotent seed data for K-Assist booking prototype (Busan)
-- Deterministic UUIDs allow safe re-runs without duplicating rows or violating slot triggers.

-- 1. Services (6)
insert into public.services (
  id,
  slug,
  name,
  category,
  description,
  icon_name,
  default_duration_minutes,
  sort_order,
  is_active
)
values
  (
    '00000000-0000-4000-8000-000000000101',
    'bank',
    'Bank visits',
    'finance',
    'Accounts, appointments & paperwork',
    'Landmark',
    60,
    1,
    true
  ),
  (
    '00000000-0000-4000-8000-000000000102',
    'phone',
    'Phone setup',
    'connectivity',
    'SIM cards, plans & getting connected',
    'Smartphone',
    60,
    2,
    true
  ),
  (
    '00000000-0000-4000-8000-000000000103',
    'forms',
    'Government forms',
    'government',
    'Forms & visits, one step at a time',
    'FileText',
    60,
    3,
    true
  ),
  (
    '00000000-0000-4000-8000-000000000104',
    'housing',
    'Housing appointments',
    'housing',
    'A familiar face at your next viewing',
    'House',
    60,
    4,
    true
  ),
  (
    '00000000-0000-4000-8000-000000000105',
    'university',
    'University admin',
    'education',
    'Getting settled into campus life',
    'GraduationCap',
    60,
    5,
    true
  ),
  (
    '00000000-0000-4000-8000-000000000106',
    'shopping',
    'Shopping & reservations',
    'lifestyle',
    'Everyday plans, made easier',
    'ShoppingBag',
    60,
    6,
    true
  )
on conflict (id) do update
set
  slug = excluded.slug,
  name = excluded.name,
  category = excluded.category,
  description = excluded.description,
  icon_name = excluded.icon_name,
  default_duration_minutes = excluded.default_duration_minutes,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;

-- 2. Profiles: 3 Helpers + 1 Sample Seeker
insert into public.profiles (
  id,
  slug,
  role,
  display_name,
  preferred_language,
  languages,
  country,
  city,
  area,
  tagline,
  bio,
  accent_color,
  hourly_rate_krw,
  availability_summary,
  is_active
)
values
  (
    '00000000-0000-4000-8000-000000000201',
    'ananya',
    'helper',
    'Ananya Rao',
    'English',
    array['English', 'Hindi', 'Korean']::text[],
    'India',
    'Busan',
    'Nam-gu',
    'A little local knowledge. A lot of understanding.',
    'I moved to Busan for university and stayed for the sea, the food, and the people. I remember how much easier the first few appointments felt with someone beside me. Happy to do the same for you.',
    '#E8DED1',
    18000,
    'Available this week',
    true
  ),
  (
    '00000000-0000-4000-8000-000000000202',
    'daniel',
    'helper',
    'Daniel Reyes',
    'English',
    array['English', 'Tagalog', 'Korean']::text[],
    'Philippines',
    'Busan',
    'Suyeong-gu',
    'Let’s figure out your next step together.',
    'Busan has been home for four years. From finding a place to live to sorting out a phone plan, I can walk through the everyday details with you, in a language that feels comfortable.',
    '#DCE5DD',
    20000,
    'Available tomorrow',
    true
  ),
  (
    '00000000-0000-4000-8000-000000000203',
    'sarah',
    'helper',
    'Sarah Kim',
    'English',
    array['English', 'Korean']::text[],
    'United States',
    'Busan',
    'Haeundae-gu',
    'Making a new city feel a little more like home.',
    'I grew up between Korea and the US. I love helping newcomers feel at ease, whether we’re visiting an office, reading through forms, or working out what to do next.',
    '#DFE5F1',
    22000,
    'Available this week',
    true
  ),
  (
    '00000000-0000-4000-8000-000000000204',
    'yatin',
    'seeker',
    'Yatin',
    'English',
    array['English']::text[],
    null,
    'Busan',
    null,
    null,
    null,
    null,
    null,
    null,
    true
  )
on conflict (id) do update
set
  slug = excluded.slug,
  role = excluded.role,
  display_name = excluded.display_name,
  preferred_language = excluded.preferred_language,
  languages = excluded.languages,
  country = excluded.country,
  city = excluded.city,
  area = excluded.area,
  tagline = excluded.tagline,
  bio = excluded.bio,
  accent_color = excluded.accent_color,
  hourly_rate_krw = excluded.hourly_rate_krw,
  availability_summary = excluded.availability_summary,
  is_active = excluded.is_active;

-- 3. Helper Services (9)
insert into public.helper_services (
  id,
  helper_id,
  service_id,
  price_krw,
  duration_minutes,
  meeting_modes,
  is_active
)
values
  -- Ananya: bank, phone, university (18,000 KRW)
  (
    '00000000-0000-4000-8000-000000000301',
    '00000000-0000-4000-8000-000000000201',
    '00000000-0000-4000-8000-000000000101',
    18000,
    60,
    array['in_person']::public.meeting_mode[],
    true
  ),
  (
    '00000000-0000-4000-8000-000000000302',
    '00000000-0000-4000-8000-000000000201',
    '00000000-0000-4000-8000-000000000102',
    18000,
    60,
    array['in_person', 'video']::public.meeting_mode[],
    true
  ),
  (
    '00000000-0000-4000-8000-000000000303',
    '00000000-0000-4000-8000-000000000201',
    '00000000-0000-4000-8000-000000000105',
    18000,
    60,
    array['in_person', 'video', 'chat']::public.meeting_mode[],
    true
  ),
  -- Daniel: housing, phone, shopping (20,000 KRW)
  (
    '00000000-0000-4000-8000-000000000304',
    '00000000-0000-4000-8000-000000000202',
    '00000000-0000-4000-8000-000000000104',
    20000,
    60,
    array['in_person']::public.meeting_mode[],
    true
  ),
  (
    '00000000-0000-4000-8000-000000000305',
    '00000000-0000-4000-8000-000000000202',
    '00000000-0000-4000-8000-000000000102',
    20000,
    60,
    array['in_person', 'video']::public.meeting_mode[],
    true
  ),
  (
    '00000000-0000-4000-8000-000000000306',
    '00000000-0000-4000-8000-000000000202',
    '00000000-0000-4000-8000-000000000106',
    20000,
    60,
    array['in_person', 'chat']::public.meeting_mode[],
    true
  ),
  -- Sarah: forms, bank, housing (22,000 KRW)
  (
    '00000000-0000-4000-8000-000000000307',
    '00000000-0000-4000-8000-000000000203',
    '00000000-0000-4000-8000-000000000103',
    22000,
    60,
    array['in_person', 'video']::public.meeting_mode[],
    true
  ),
  (
    '00000000-0000-4000-8000-000000000308',
    '00000000-0000-4000-8000-000000000203',
    '00000000-0000-4000-8000-000000000101',
    22000,
    60,
    array['in_person']::public.meeting_mode[],
    true
  ),
  (
    '00000000-0000-4000-8000-000000000309',
    '00000000-0000-4000-8000-000000000203',
    '00000000-0000-4000-8000-000000000104',
    22000,
    60,
    array['in_person']::public.meeting_mode[],
    true
  )
on conflict (id) do update
set
  price_krw = excluded.price_krw,
  duration_minutes = excluded.duration_minutes,
  meeting_modes = excluded.meeting_modes,
  is_active = excluded.is_active;

-- 4. Helper Availability Slots (24 slots across Dec 10-16, 2026 KST; 8 per helper)
insert into public.helper_availability_slots (
  id,
  helper_id,
  starts_at,
  ends_at,
  timezone,
  is_booked
)
values
  -- Ananya (Dec 10-16, 2026)
  ('00000000-0000-4000-8000-000000000401', '00000000-0000-4000-8000-000000000201', '2026-12-10 10:00:00+09', '2026-12-10 11:00:00+09', 'Asia/Seoul', false),
  ('00000000-0000-4000-8000-000000000402', '00000000-0000-4000-8000-000000000201', '2026-12-10 14:00:00+09', '2026-12-10 15:00:00+09', 'Asia/Seoul', false),
  ('00000000-0000-4000-8000-000000000403', '00000000-0000-4000-8000-000000000201', '2026-12-11 11:00:00+09', '2026-12-11 12:00:00+09', 'Asia/Seoul', false),
  ('00000000-0000-4000-8000-000000000404', '00000000-0000-4000-8000-000000000201', '2026-12-12 15:00:00+09', '2026-12-12 16:00:00+09', 'Asia/Seoul', false),
  ('00000000-0000-4000-8000-000000000405', '00000000-0000-4000-8000-000000000201', '2026-12-13 13:00:00+09', '2026-12-13 14:00:00+09', 'Asia/Seoul', false),
  ('00000000-0000-4000-8000-000000000406', '00000000-0000-4000-8000-000000000201', '2026-12-14 10:30:00+09', '2026-12-14 11:30:00+09', 'Asia/Seoul', false),
  ('00000000-0000-4000-8000-000000000407', '00000000-0000-4000-8000-000000000201', '2026-12-15 16:00:00+09', '2026-12-15 17:00:00+09', 'Asia/Seoul', false),
  ('00000000-0000-4000-8000-000000000408', '00000000-0000-4000-8000-000000000201', '2026-12-16 14:00:00+09', '2026-12-16 15:00:00+09', 'Asia/Seoul', false),
  -- Daniel (Dec 10-16, 2026)
  ('00000000-0000-4000-8000-000000000411', '00000000-0000-4000-8000-000000000202', '2026-12-10 11:00:00+09', '2026-12-10 12:00:00+09', 'Asia/Seoul', false),
  ('00000000-0000-4000-8000-000000000412', '00000000-0000-4000-8000-000000000202', '2026-12-10 15:30:00+09', '2026-12-10 16:30:00+09', 'Asia/Seoul', false),
  ('00000000-0000-4000-8000-000000000413', '00000000-0000-4000-8000-000000000202', '2026-12-11 14:00:00+09', '2026-12-11 15:00:00+09', 'Asia/Seoul', false),
  ('00000000-0000-4000-8000-000000000414', '00000000-0000-4000-8000-000000000202', '2026-12-12 10:00:00+09', '2026-12-12 11:00:00+09', 'Asia/Seoul', false),
  ('00000000-0000-4000-8000-000000000415', '00000000-0000-4000-8000-000000000202', '2026-12-13 16:00:00+09', '2026-12-13 17:00:00+09', 'Asia/Seoul', false),
  ('00000000-0000-4000-8000-000000000416', '00000000-0000-4000-8000-000000000202', '2026-12-14 13:00:00+09', '2026-12-14 14:00:00+09', 'Asia/Seoul', false),
  ('00000000-0000-4000-8000-000000000417', '00000000-0000-4000-8000-000000000202', '2026-12-15 11:00:00+09', '2026-12-15 12:00:00+09', 'Asia/Seoul', false),
  ('00000000-0000-4000-8000-000000000418', '00000000-0000-4000-8000-000000000202', '2026-12-16 15:00:00+09', '2026-12-16 16:00:00+09', 'Asia/Seoul', false),
  -- Sarah (Dec 11-16, 2026)
  ('00000000-0000-4000-8000-000000000421', '00000000-0000-4000-8000-000000000203', '2026-12-11 10:00:00+09', '2026-12-11 11:00:00+09', 'Asia/Seoul', false),
  ('00000000-0000-4000-8000-000000000422', '00000000-0000-4000-8000-000000000203', '2026-12-11 15:00:00+09', '2026-12-11 16:00:00+09', 'Asia/Seoul', false),
  ('00000000-0000-4000-8000-000000000423', '00000000-0000-4000-8000-000000000203', '2026-12-12 13:00:00+09', '2026-12-12 14:00:00+09', 'Asia/Seoul', false),
  ('00000000-0000-4000-8000-000000000424', '00000000-0000-4000-8000-000000000203', '2026-12-13 11:00:00+09', '2026-12-13 12:00:00+09', 'Asia/Seoul', false),
  ('00000000-0000-4000-8000-000000000425', '00000000-0000-4000-8000-000000000203', '2026-12-14 14:00:00+09', '2026-12-14 15:00:00+09', 'Asia/Seoul', false),
  ('00000000-0000-4000-8000-000000000426', '00000000-0000-4000-8000-000000000203', '2026-12-15 10:00:00+09', '2026-12-15 11:00:00+09', 'Asia/Seoul', false),
  ('00000000-0000-4000-8000-000000000427', '00000000-0000-4000-8000-000000000203', '2026-12-15 15:00:00+09', '2026-12-15 16:00:00+09', 'Asia/Seoul', false),
  ('00000000-0000-4000-8000-000000000428', '00000000-0000-4000-8000-000000000203', '2026-12-16 11:00:00+09', '2026-12-16 12:00:00+09', 'Asia/Seoul', false)
on conflict (id) do nothing;

-- 5. Sample Bookings (2 for Yatin; using WHERE NOT EXISTS so re-runs do not re-trigger slot checks)
insert into public.bookings (
  id,
  reference_code,
  seeker_id,
  helper_id,
  service_id,
  helper_service_id,
  availability_slot_id,
  scheduled_start,
  scheduled_end,
  meeting_mode,
  meeting_location,
  seeker_notes,
  status,
  quoted_price_krw,
  currency,
  payment_method,
  payment_status,
  payment_reference,
  paid_at
)
select
  '00000000-0000-4000-8000-000000000501'::uuid,
  'KA-SEED01',
  '00000000-0000-4000-8000-000000000204'::uuid,
  '00000000-0000-4000-8000-000000000201'::uuid,
  '00000000-0000-4000-8000-000000000101'::uuid,
  '00000000-0000-4000-8000-000000000301'::uuid,
  '00000000-0000-4000-8000-000000000401'::uuid,
  '2026-12-10 10:00:00+09'::timestamptz,
  '2026-12-10 11:00:00+09'::timestamptz,
  'in_person'::public.meeting_mode,
  'Hana Bank Kyungsung Univ. Branch',
  'Opening a new Korean bank account with ARC and passport.',
  'confirmed'::public.booking_status,
  18000,
  'KRW',
  'bank_transfer'::public.payment_method,
  'confirmed'::public.payment_status,
  'KA-SEED01',
  '2026-12-09 09:00:00+09'::timestamptz
where not exists (
  select 1 from public.bookings where id = '00000000-0000-4000-8000-000000000501'::uuid
);

insert into public.bookings (
  id,
  reference_code,
  seeker_id,
  helper_id,
  service_id,
  helper_service_id,
  availability_slot_id,
  scheduled_start,
  scheduled_end,
  meeting_mode,
  meeting_location,
  seeker_notes,
  status,
  quoted_price_krw,
  currency,
  payment_method,
  payment_status
)
select
  '00000000-0000-4000-8000-000000000502'::uuid,
  'KA-SEED02',
  '00000000-0000-4000-8000-000000000204'::uuid,
  '00000000-0000-4000-8000-000000000202'::uuid,
  '00000000-0000-4000-8000-000000000102'::uuid,
  '00000000-0000-4000-8000-000000000305'::uuid,
  '00000000-0000-4000-8000-000000000411'::uuid,
  '2026-12-10 11:00:00+09'::timestamptz,
  '2026-12-10 12:00:00+09'::timestamptz,
  'in_person'::public.meeting_mode,
  'KT Plaza Gwangan',
  'Switching from prepaid SIM to a postpaid monthly plan.',
  'pending'::public.booking_status,
  20000,
  'KRW',
  'bank_transfer'::public.payment_method,
  'pending'::public.payment_status
where not exists (
  select 1 from public.bookings where id = '00000000-0000-4000-8000-000000000502'::uuid
);
