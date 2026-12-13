-- Shared backward-compatible migration for Assistant workflow, operating area,
-- flexible duration bookings, manual payments/payouts/refunds, and admin controls
-- (#66, #48, #49, #67, #50).
--
-- Idempotent and preserves all existing seeded services, active helpers,
-- bookings, availability slots, and direct messages.

-- ============================================================================
-- 1. Services: hourly rate defaults & illustrative ranges
-- ============================================================================
alter table public.services
  add column if not exists default_hourly_rate_krw integer not null default 20000,
  add column if not exists min_hourly_rate_krw integer not null default 15000,
  add column if not exists max_hourly_rate_krw integer not null default 35000;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'services_default_hourly_rate_krw_check'
      and conrelid = 'public.services'::regclass
  ) then
    alter table public.services
      add constraint services_default_hourly_rate_krw_check
      check (default_hourly_rate_krw >= 0);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'services_min_hourly_rate_krw_check'
      and conrelid = 'public.services'::regclass
  ) then
    alter table public.services
      add constraint services_min_hourly_rate_krw_check
      check (min_hourly_rate_krw >= 0);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'services_max_hourly_rate_krw_check'
      and conrelid = 'public.services'::regclass
  ) then
    alter table public.services
      add constraint services_max_hourly_rate_krw_check
      check (max_hourly_rate_krw >= min_hourly_rate_krw);
  end if;
end
$$;

update public.services
set
  default_hourly_rate_krw = case slug
    when 'bank' then 22000
    when 'phone' then 18000
    when 'forms' then 24000
    when 'housing' then 25000
    when 'university' then 18000
    when 'shopping' then 18000
    else default_hourly_rate_krw
  end,
  min_hourly_rate_krw = case slug
    when 'bank' then 18000
    when 'phone' then 15000
    when 'forms' then 18000
    when 'housing' then 20000
    when 'university' then 15000
    when 'shopping' then 15000
    else min_hourly_rate_krw
  end,
  max_hourly_rate_krw = case slug
    when 'bank' then 32000
    when 'phone' then 28000
    when 'forms' then 35000
    when 'housing' then 35000
    when 'university' then 28000
    when 'shopping' then 28000
    else max_hourly_rate_krw
  end
where slug in ('bank', 'phone', 'forms', 'housing', 'university', 'shopping');

-- ============================================================================
-- 2. Profiles: public assistant lifecycle & approximate operating area fields
--    (strictly public fields only — never private address, contact, or bank)
-- ============================================================================
alter table public.profiles
  add column if not exists assistant_status text not null default 'none',
  add column if not exists public_area_lat double precision,
  add column if not exists public_area_lng double precision,
  add column if not exists public_area_label text,
  add column if not exists operating_radius_km integer,
  add column if not exists profile_published_at timestamptz;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_assistant_status_check'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_assistant_status_check
      check (
        assistant_status in (
          'none',
          'draft',
          'submitted',
          'processing',
          'changes_requested',
          'approved_setup_required',
          'active',
          'suspended',
          'rejected'
        )
      );
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_operating_radius_km_check'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_operating_radius_km_check
      check (operating_radius_km is null or operating_radius_km in (5, 10, 20, 30, 50));
  end if;
end
$$;

-- Backfill existing active helpers safely before tightening helper predicates
update public.profiles
set
  assistant_status = case
    when assistant_status = 'none' then 'active'
    else assistant_status
  end,
  operating_radius_km = coalesce(operating_radius_km, 10),
  profile_published_at = coalesce(profile_published_at, created_at),
  public_area_lat = coalesce(
    public_area_lat,
    case
      when area = 'Nam-gu' then 35.1365
      when area = 'Suyeong-gu' then 35.1456
      when area = 'Haeundae-gu' then 35.1631
      when city = 'Busan' then 35.1796
      else null
    end
  ),
  public_area_lng = coalesce(
    public_area_lng,
    case
      when area = 'Nam-gu' then 129.0844
      when area = 'Suyeong-gu' then 129.1132
      when area = 'Haeundae-gu' then 129.1635
      when city = 'Busan' then 129.0756
      else null
    end
  ),
  public_area_label = coalesce(
    public_area_label,
    nullif(concat_ws(', ', nullif(btrim(area), ''), nullif(btrim(city), '')), ''),
    'Busan'
  )
where role = 'helper'
  and is_active = true;

create index if not exists profiles_assistant_status_idx
  on public.profiles (assistant_status)
  where assistant_status <> 'none';

create or replace function public.is_current_profile_helper()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where auth_user_id = auth.uid()
      and role = 'helper'
      and is_active = true
      and assistant_status = 'active'
  );
$$;

create or replace function public.guard_profile_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_is_privileged boolean;
begin
  v_is_privileged := coalesce(auth.role(), '') = 'service_role'
    or (coalesce(auth.role(), '') = '' and session_user in ('postgres', 'supabase_admin'))
    or coalesce(current_setting('kassist.trusted_profile_write', true), '') = 'on';

  if not v_is_privileged then
    if new.id is distinct from old.id
      or new.auth_user_id is distinct from old.auth_user_id
      or new.role is distinct from old.role
      or new.is_active is distinct from old.is_active
      or new.assistant_status is distinct from old.assistant_status
      or new.hourly_rate_krw is distinct from old.hourly_rate_krw
      or new.profile_published_at is distinct from old.profile_published_at
    then
      raise exception 'Protected profile fields cannot be modified by users'
        using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists profiles_guard_update on public.profiles;
create trigger profiles_guard_update
  before update on public.profiles
  for each row execute function public.guard_profile_update();

drop policy if exists profiles_select on public.profiles;
create policy profiles_select
  on public.profiles
  for select
  to anon, authenticated
  using (
    (role = 'helper' and is_active = true and assistant_status = 'active')
    or (auth_user_id = auth.uid())
    or exists (
      select 1
      from public.bookings b
      where b.seeker_id = profiles.id
        and b.helper_id = public.current_profile_id()
    )
    or exists (
      select 1
      from public.direct_messages dm
      where dm.seeker_id = profiles.id
        and dm.helper_id = public.current_profile_id()
    )
  );

drop policy if exists profiles_insert_own on public.profiles;
create policy profiles_insert_own
  on public.profiles
  for insert
  to authenticated
  with check (
    auth_user_id = auth.uid()
    and role = 'seeker'
    and assistant_status = 'none'
    and hourly_rate_krw is null
    and profile_published_at is null
  );

-- ============================================================================
-- 3. Private active assistant details (strictly owner-read, admin/trigger write)
-- ============================================================================
create table if not exists public.assistant_private_details (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  auth_user_id uuid not null unique references auth.users(id) on delete cascade,
  private_korean_address text,
  base_lat double precision,
  base_lng double precision,
  preferred_contact_method text check (
    preferred_contact_method is null
    or preferred_contact_method in ('kakaotalk', 'phone_sms', 'whatsapp', 'telegram', 'email')
  ),
  preferred_contact_handle text,
  payout_bank_name text,
  payout_account_holder text,
  payout_account_number text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists assistant_private_details_set_updated_at on public.assistant_private_details;
create trigger assistant_private_details_set_updated_at
  before update on public.assistant_private_details
  for each row execute function public.set_updated_at();

alter table public.assistant_private_details enable row level security;

drop policy if exists assistant_private_details_select_own on public.assistant_private_details;
create policy assistant_private_details_select_own
  on public.assistant_private_details
  for select
  to authenticated
  using (
    coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
    and auth_user_id = auth.uid()
  );

revoke all on public.assistant_private_details from anon;
revoke insert, update, delete on public.assistant_private_details from authenticated;
grant select on public.assistant_private_details to authenticated;

-- ============================================================================
-- 4. Assistant applications (strictly private, owner-only + service_role)
-- ============================================================================
create table if not exists public.assistant_applications (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references public.profiles(id) on delete cascade,
  auth_user_id uuid not null unique references auth.users(id) on delete cascade,
  status text not null default 'draft' check (
    status in ('draft', 'submitted', 'processing', 'changes_requested', 'approved', 'rejected')
  ),
  current_step integer not null default 0 check (current_step between 0 and 3),
  consent_accepted boolean not null default false,
  consent_accepted_at timestamptz,
  full_name text,
  avatar_url text,
  nationality text,
  contact_email text,
  languages text[] not null default '{}'::text[],
  bio text,
  private_korean_address text,
  base_lat double precision,
  base_lng double precision,
  public_area_lat double precision,
  public_area_lng double precision,
  public_area_label text,
  operating_radius_km integer default 10 check (
    operating_radius_km is null or operating_radius_km in (5, 10, 20, 30, 50)
  ),
  preferred_contact_method text check (
    preferred_contact_method is null
    or preferred_contact_method in ('kakaotalk', 'phone_sms', 'whatsapp', 'telegram', 'email')
  ),
  preferred_contact_handle text,
  selected_services jsonb not null default '[]'::jsonb,
  weekly_availability jsonb not null default '[]'::jsonb,
  date_exclusions jsonb not null default '[]'::jsonb,
  payout_bank_name text,
  payout_account_holder text,
  payout_account_number text,
  reviewer_note text,
  submitted_at timestamptz,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists assistant_applications_status_idx
  on public.assistant_applications (status, updated_at desc);

drop trigger if exists assistant_applications_set_updated_at on public.assistant_applications;
create trigger assistant_applications_set_updated_at
  before update on public.assistant_applications
  for each row execute function public.set_updated_at();

create or replace function public.count_words(p_text text)
returns integer
language sql
immutable
as $$
  select case
    when nullif(btrim(coalesce(p_text, '')), '') is null then 0
    else coalesce(array_length(regexp_split_to_array(btrim(p_text), '\s+'), 1), 0)
  end;
$$;

create or replace function public.guard_assistant_application_write()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_is_privileged boolean;
begin
  v_is_privileged := coalesce(auth.role(), '') = 'service_role'
    or (coalesce(auth.role(), '') = '' and session_user in ('postgres', 'supabase_admin'));

  if new.consent_accepted = true and new.consent_accepted_at is null then
    new.consent_accepted_at := now();
  end if;

  if not v_is_privileged then
    if coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = true then
      raise exception 'Anonymous users cannot submit assistant applications'
        using errcode = '42501';
    end if;

    if tg_op = 'INSERT' then
      new.auth_user_id := auth.uid();
      new.profile_id := public.current_profile_id();

      if new.profile_id is null then
        raise exception 'Authenticated user profile not found'
          using errcode = '22023';
      end if;

      if new.status not in ('draft', 'submitted') then
        raise exception 'Applicants may only save a draft or submit an application'
          using errcode = '42501';
      end if;

      new.reviewer_note := null;
      new.reviewed_at := null;
    else
      if new.id is distinct from old.id
        or new.profile_id is distinct from old.profile_id
        or new.auth_user_id is distinct from old.auth_user_id
      then
        raise exception 'Application identity fields cannot be modified'
          using errcode = '42501';
      end if;

      if new.reviewer_note is distinct from old.reviewer_note
        or new.reviewed_at is distinct from old.reviewed_at
      then
        raise exception 'Reviewer fields cannot be modified by applicants'
          using errcode = '42501';
      end if;

      if old.status not in ('draft', 'changes_requested') then
        raise exception 'Application cannot be modified while in status %', old.status
          using errcode = '42501';
      end if;

      if new.status is distinct from old.status
        and new.status not in ('draft', 'submitted')
      then
        raise exception 'Applicants may only set status to draft or submitted'
          using errcode = '42501';
      end if;
    end if;

    if new.status = 'submitted' then
      if not new.consent_accepted then
        raise exception 'Consent must be accepted before submitting'
          using errcode = '22023';
      end if;

      if public.count_words(new.bio) > 200 then
        raise exception 'Personal bio must be 200 words or fewer'
          using errcode = '22023';
      end if;

      if tg_op = 'INSERT' or old.status is distinct from 'submitted' then
        new.submitted_at := now();
      end if;
    end if;
  else
    if tg_op = 'UPDATE'
      and new.status is distinct from old.status
      and new.status in ('changes_requested', 'approved', 'rejected')
      and new.reviewed_at is null
    then
      new.reviewed_at := now();
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists assistant_applications_guard_write on public.assistant_applications;
create trigger assistant_applications_guard_write
  before insert or update on public.assistant_applications
  for each row execute function public.guard_assistant_application_write();

create or replace function public.sync_assistant_application_state()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_current_status text;
  v_target_status text;
begin
  select assistant_status
  into v_current_status
  from public.profiles
  where id = new.profile_id;

  if new.status = 'approved' then
    insert into public.assistant_private_details (
      profile_id,
      auth_user_id,
      private_korean_address,
      base_lat,
      base_lng,
      preferred_contact_method,
      preferred_contact_handle,
      payout_bank_name,
      payout_account_holder,
      payout_account_number
    )
    values (
      new.profile_id,
      new.auth_user_id,
      new.private_korean_address,
      new.base_lat,
      new.base_lng,
      new.preferred_contact_method,
      new.preferred_contact_handle,
      new.payout_bank_name,
      new.payout_account_holder,
      new.payout_account_number
    )
    on conflict (profile_id) do update
    set
      private_korean_address = excluded.private_korean_address,
      base_lat = excluded.base_lat,
      base_lng = excluded.base_lng,
      preferred_contact_method = excluded.preferred_contact_method,
      preferred_contact_handle = excluded.preferred_contact_handle,
      payout_bank_name = excluded.payout_bank_name,
      payout_account_holder = excluded.payout_account_holder,
      payout_account_number = excluded.payout_account_number;

    if coalesce(v_current_status, 'none') not in ('active', 'suspended') then
      v_target_status := 'approved_setup_required';
    end if;
  elsif new.status in ('draft', 'submitted', 'processing', 'changes_requested', 'rejected') then
    if coalesce(v_current_status, 'none') not in ('active', 'suspended') then
      v_target_status := new.status;
    end if;
  end if;

  if v_target_status is not null and v_target_status is distinct from v_current_status then
    perform set_config('kassist.trusted_profile_write', 'on', true);
    update public.profiles
    set assistant_status = v_target_status
    where id = new.profile_id;
    perform set_config('kassist.trusted_profile_write', '', true);
  end if;

  return new;
end;
$$;

drop trigger if exists assistant_applications_sync_state on public.assistant_applications;
create trigger assistant_applications_sync_state
  after insert or update on public.assistant_applications
  for each row execute function public.sync_assistant_application_state();

alter table public.assistant_applications enable row level security;

drop policy if exists assistant_applications_select_own on public.assistant_applications;
create policy assistant_applications_select_own
  on public.assistant_applications
  for select
  to authenticated
  using (
    coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
    and auth_user_id = auth.uid()
  );

drop policy if exists assistant_applications_insert_own on public.assistant_applications;
create policy assistant_applications_insert_own
  on public.assistant_applications
  for insert
  to authenticated
  with check (
    coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
    and auth_user_id = auth.uid()
    and profile_id = public.current_profile_id()
    and status in ('draft', 'submitted')
  );

drop policy if exists assistant_applications_update_own on public.assistant_applications;
create policy assistant_applications_update_own
  on public.assistant_applications
  for update
  to authenticated
  using (
    coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
    and auth_user_id = auth.uid()
  )
  with check (
    coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
    and auth_user_id = auth.uid()
    and profile_id = public.current_profile_id()
  );

revoke all on public.assistant_applications from anon;
revoke delete on public.assistant_applications from authenticated;
grant select, insert, update on public.assistant_applications to authenticated;

-- ============================================================================
-- 5. Assistant change requests (admin-moderated post-approval edits)
-- ============================================================================
create table if not exists public.assistant_change_requests (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  auth_user_id uuid not null references auth.users(id) on delete cascade,
  change_type text not null check (change_type in ('profile', 'payout', 'area', 'services')),
  explanation text not null check (char_length(btrim(explanation)) > 0),
  previous_data jsonb not null default '{}'::jsonb,
  proposed_data jsonb not null default '{}'::jsonb,
  status text not null default 'pending' check (
    status in ('pending', 'approved', 'rejected', 'changes_requested')
  ),
  reviewer_note text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists assistant_change_requests_profile_idx
  on public.assistant_change_requests (profile_id, created_at desc);

create index if not exists assistant_change_requests_status_idx
  on public.assistant_change_requests (status, created_at desc);

drop trigger if exists assistant_change_requests_set_updated_at on public.assistant_change_requests;
create trigger assistant_change_requests_set_updated_at
  before update on public.assistant_change_requests
  for each row execute function public.set_updated_at();

create or replace function public.guard_assistant_change_request_write()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_is_privileged boolean;
begin
  v_is_privileged := coalesce(auth.role(), '') = 'service_role'
    or (coalesce(auth.role(), '') = '' and session_user in ('postgres', 'supabase_admin'));

  if not v_is_privileged then
    if coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = true then
      raise exception 'Anonymous users cannot submit change requests'
        using errcode = '42501';
    end if;

    if tg_op = 'UPDATE' then
      raise exception 'Change requests cannot be edited after submission'
        using errcode = '42501';
    end if;

    new.auth_user_id := auth.uid();
    new.profile_id := public.current_profile_id();
    new.status := 'pending';
    new.reviewer_note := null;
    new.reviewed_at := null;
  else
    if tg_op = 'UPDATE'
      and new.status is distinct from old.status
      and new.status in ('approved', 'rejected', 'changes_requested')
      and new.reviewed_at is null
    then
      new.reviewed_at := now();
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists assistant_change_requests_guard_write on public.assistant_change_requests;
create trigger assistant_change_requests_guard_write
  before insert or update on public.assistant_change_requests
  for each row execute function public.guard_assistant_change_request_write();

alter table public.assistant_change_requests enable row level security;

drop policy if exists assistant_change_requests_select_own on public.assistant_change_requests;
create policy assistant_change_requests_select_own
  on public.assistant_change_requests
  for select
  to authenticated
  using (
    coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
    and auth_user_id = auth.uid()
  );

drop policy if exists assistant_change_requests_insert_own on public.assistant_change_requests;
create policy assistant_change_requests_insert_own
  on public.assistant_change_requests
  for insert
  to authenticated
  with check (
    coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
    and auth_user_id = auth.uid()
    and profile_id = public.current_profile_id()
    and status = 'pending'
  );

revoke all on public.assistant_change_requests from anon;
revoke update, delete on public.assistant_change_requests from authenticated;
grant select, insert on public.assistant_change_requests to authenticated;

-- ============================================================================
-- 6. Weekly availability & date exclusions (for #66, #49, #67)
-- ============================================================================
create table if not exists public.assistant_weekly_availability (
  id uuid primary key default gen_random_uuid(),
  helper_id uuid not null references public.profiles(id) on delete cascade,
  day_of_week integer not null check (day_of_week between 0 and 6),
  start_minute integer not null check (start_minute >= 0 and start_minute <= 1410 and start_minute % 30 = 0),
  end_minute integer not null check (end_minute >= 30 and end_minute <= 1440 and end_minute % 30 = 0 and end_minute > start_minute),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (helper_id, day_of_week, start_minute, end_minute)
);

create index if not exists assistant_weekly_availability_helper_idx
  on public.assistant_weekly_availability (helper_id, day_of_week)
  where is_active;

drop trigger if exists assistant_weekly_availability_set_updated_at on public.assistant_weekly_availability;
create trigger assistant_weekly_availability_set_updated_at
  before update on public.assistant_weekly_availability
  for each row execute function public.set_updated_at();

alter table public.assistant_weekly_availability enable row level security;

drop policy if exists assistant_weekly_availability_select on public.assistant_weekly_availability;
create policy assistant_weekly_availability_select
  on public.assistant_weekly_availability
  for select
  to anon, authenticated
  using (true);

drop policy if exists assistant_weekly_availability_insert_own on public.assistant_weekly_availability;
create policy assistant_weekly_availability_insert_own
  on public.assistant_weekly_availability
  for insert
  to authenticated
  with check (
    helper_id = public.current_profile_id()
    and public.is_current_profile_helper()
  );

drop policy if exists assistant_weekly_availability_update_own on public.assistant_weekly_availability;
create policy assistant_weekly_availability_update_own
  on public.assistant_weekly_availability
  for update
  to authenticated
  using (
    helper_id = public.current_profile_id()
    and public.is_current_profile_helper()
  )
  with check (
    helper_id = public.current_profile_id()
    and public.is_current_profile_helper()
  );

drop policy if exists assistant_weekly_availability_delete_own on public.assistant_weekly_availability;
create policy assistant_weekly_availability_delete_own
  on public.assistant_weekly_availability
  for delete
  to authenticated
  using (
    helper_id = public.current_profile_id()
    and public.is_current_profile_helper()
  );

create table if not exists public.assistant_date_exclusions (
  id uuid primary key default gen_random_uuid(),
  helper_id uuid not null references public.profiles(id) on delete cascade,
  excluded_date date not null,
  reason text,
  created_at timestamptz not null default now(),
  unique (helper_id, excluded_date)
);

create index if not exists assistant_date_exclusions_helper_idx
  on public.assistant_date_exclusions (helper_id, excluded_date);

alter table public.assistant_date_exclusions enable row level security;

drop policy if exists assistant_date_exclusions_select on public.assistant_date_exclusions;
create policy assistant_date_exclusions_select
  on public.assistant_date_exclusions
  for select
  to anon, authenticated
  using (true);

drop policy if exists assistant_date_exclusions_insert_own on public.assistant_date_exclusions;
create policy assistant_date_exclusions_insert_own
  on public.assistant_date_exclusions
  for insert
  to authenticated
  with check (
    helper_id = public.current_profile_id()
    and public.is_current_profile_helper()
  );

drop policy if exists assistant_date_exclusions_update_own on public.assistant_date_exclusions;
create policy assistant_date_exclusions_update_own
  on public.assistant_date_exclusions
  for update
  to authenticated
  using (
    helper_id = public.current_profile_id()
    and public.is_current_profile_helper()
  )
  with check (
    helper_id = public.current_profile_id()
    and public.is_current_profile_helper()
  );

drop policy if exists assistant_date_exclusions_delete_own on public.assistant_date_exclusions;
create policy assistant_date_exclusions_delete_own
  on public.assistant_date_exclusions
  for delete
  to authenticated
  using (
    helper_id = public.current_profile_id()
    and public.is_current_profile_helper()
  );

-- Seed sensible Mon-Sat 09:00-18:00 KST availability for existing seeded helpers
insert into public.assistant_weekly_availability (helper_id, day_of_week, start_minute, end_minute, is_active)
select p.id, d.day_of_week, 540, 1080, true
from public.profiles p
cross join (values (1), (2), (3), (4), (5), (6)) as d(day_of_week)
where p.id in (
  '00000000-0000-4000-8000-000000000201'::uuid,
  '00000000-0000-4000-8000-000000000202'::uuid,
  '00000000-0000-4000-8000-000000000203'::uuid
)
on conflict (helper_id, day_of_week, start_minute, end_minute) do nothing;

-- ============================================================================
-- 7. Platform settings singleton (manual bank details + commission rate)
-- ============================================================================
create table if not exists public.platform_settings (
  id integer primary key default 1 check (id = 1),
  bank_name text not null default 'KB Kookmin Bank',
  bank_account_holder text not null default 'K-Assist Korea (Demo)',
  bank_account_number text not null default '123401-04-567890',
  bank_transfer_note text not null default 'Include your booking code as the transfer memo. Toss Payments is coming soon.',
  commission_rate_bps integer not null default 1500 check (commission_rate_bps between 0 and 10000),
  updated_at timestamptz not null default now()
);

drop trigger if exists platform_settings_set_updated_at on public.platform_settings;
create trigger platform_settings_set_updated_at
  before update on public.platform_settings
  for each row execute function public.set_updated_at();

alter table public.platform_settings enable row level security;

drop policy if exists platform_settings_select_all on public.platform_settings;
create policy platform_settings_select_all
  on public.platform_settings
  for select
  to anon, authenticated
  using (true);

revoke insert, update, delete on public.platform_settings from anon, authenticated;
grant select on public.platform_settings to anon, authenticated;

insert into public.platform_settings (id)
values (1)
on conflict (id) do nothing;

-- ============================================================================
-- 8. Bookings additions + upgraded insert/update triggers (#67, #49, #50)
-- ============================================================================
alter table public.bookings
  add column if not exists duration_minutes integer not null default 60,
  add column if not exists hourly_rate_krw integer,
  add column if not exists commission_rate_bps integer not null default 1500,
  add column if not exists commission_amount_krw integer not null default 0,
  add column if not exists assistant_payout_krw integer not null default 0,
  add column if not exists payout_status text not null default 'pending',
  add column if not exists payout_completed_at timestamptz,
  add column if not exists refund_status text not null default 'none',
  add column if not exists refunded_at timestamptz,
  add column if not exists proposed_start timestamptz,
  add column if not exists proposed_end timestamptz,
  add column if not exists proposed_by text,
  add column if not exists proposal_note text,
  add column if not exists completed_at timestamptz;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'bookings_duration_minutes_check'
      and conrelid = 'public.bookings'::regclass
  ) then
    alter table public.bookings
      add constraint bookings_duration_minutes_check
      check (duration_minutes >= 30 and duration_minutes % 30 = 0);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'bookings_hourly_rate_krw_check'
      and conrelid = 'public.bookings'::regclass
  ) then
    alter table public.bookings
      add constraint bookings_hourly_rate_krw_check
      check (hourly_rate_krw is null or hourly_rate_krw >= 0);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'bookings_commission_rate_bps_check'
      and conrelid = 'public.bookings'::regclass
  ) then
    alter table public.bookings
      add constraint bookings_commission_rate_bps_check
      check (commission_rate_bps between 0 and 10000);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'bookings_payout_status_check'
      and conrelid = 'public.bookings'::regclass
  ) then
    alter table public.bookings
      add constraint bookings_payout_status_check
      check (payout_status in ('pending', 'eligible', 'completed', 'not_applicable'));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'bookings_refund_status_check'
      and conrelid = 'public.bookings'::regclass
  ) then
    alter table public.bookings
      add constraint bookings_refund_status_check
      check (refund_status in ('none', 'requested', 'refunded'));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'bookings_proposed_by_check'
      and conrelid = 'public.bookings'::regclass
  ) then
    alter table public.bookings
      add constraint bookings_proposed_by_check
      check (proposed_by is null or proposed_by in ('assistant', 'client'));
  end if;
end
$$;

-- Backfill existing bookings safely
update public.bookings
set
  duration_minutes = greatest(
    30,
    round(extract(epoch from (scheduled_end - scheduled_start)) / 1800.0)::integer * 30
  ),
  hourly_rate_krw = coalesce(
    hourly_rate_krw,
    round(
      quoted_price_krw::numeric * 60.0
      / greatest(30, round(extract(epoch from (scheduled_end - scheduled_start)) / 1800.0)::integer * 30)
    )::integer
  ),
  commission_rate_bps = coalesce(commission_rate_bps, 1500),
  commission_amount_krw = round((quoted_price_krw::numeric * coalesce(commission_rate_bps, 1500)::numeric) / 10000.0)::integer,
  assistant_payout_krw = greatest(
    0,
    quoted_price_krw - round((quoted_price_krw::numeric * coalesce(commission_rate_bps, 1500)::numeric) / 10000.0)::integer
  ),
  payout_status = case
    when status in ('cancelled', 'declined') then 'not_applicable'
    when status = 'completed' and payment_status = 'confirmed' and payout_status = 'pending' then 'eligible'
    else payout_status
  end,
  refund_status = case
    when payment_status = 'refunded' then 'refunded'
    when status in ('cancelled', 'declined') and payment_status = 'confirmed' and refund_status = 'none' then 'requested'
    else refund_status
  end
where hourly_rate_krw is null
   or (quoted_price_krw > 0 and assistant_payout_krw = 0 and commission_amount_krw = 0);

create or replace function public.prepare_booking_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_is_privileged boolean;
  v_helper_rate integer;
  v_service_default_rate integer;
  v_hs_id uuid;
  v_hs_price integer;
  v_slot record;
  v_epoch_diff bigint;
  v_duration_minutes integer;
  v_hourly_rate integer;
  v_commission_bps integer;
begin
  v_is_privileged := coalesce(auth.role(), '') = 'service_role'
    or (coalesce(auth.role(), '') = '' and session_user in ('postgres', 'supabase_admin'));

  if new.seeker_id is null then
    new.seeker_id := public.current_profile_id();
  end if;

  select hourly_rate_krw
  into v_helper_rate
  from public.profiles
  where id = new.helper_id
    and role = 'helper'
    and is_active = true
    and assistant_status = 'active';

  if not found then
    raise exception 'Selected assistant is not active or does not exist'
      using errcode = '22023';
  end if;

  select default_hourly_rate_krw
  into v_service_default_rate
  from public.services
  where id = new.service_id
    and is_active = true;

  if not found then
    raise exception 'Selected service is not active or does not exist'
      using errcode = '22023';
  end if;

  if new.helper_service_id is null then
    select id, price_krw
    into v_hs_id, v_hs_price
    from public.helper_services
    where helper_id = new.helper_id
      and service_id = new.service_id
      and is_active = true
    limit 1;

    if not found and not v_is_privileged then
      raise exception 'Selected assistant does not actively offer this service'
        using errcode = '22023';
    end if;

    new.helper_service_id := v_hs_id;
  else
    select price_krw
    into v_hs_price
    from public.helper_services
    where id = new.helper_service_id
      and helper_id = new.helper_id
      and service_id = new.service_id
      and is_active = true;

    if not found then
      raise exception 'Selected helper service does not match assistant and service'
        using errcode = '22023';
    end if;
  end if;

  -- Serialize active bookings per assistant to prevent overlapping inserts
  perform pg_advisory_xact_lock(hashtext(new.helper_id::text));

  if new.availability_slot_id is not null then
    select helper_id, starts_at, ends_at, is_booked
    into v_slot
    from public.helper_availability_slots
    where id = new.availability_slot_id
    for update;

    if not found then
      raise exception 'Availability slot does not exist'
        using errcode = '22023';
    end if;

    if v_slot.helper_id <> new.helper_id then
      raise exception 'Availability slot does not belong to the selected assistant'
        using errcode = '22023';
    end if;

    if v_slot.is_booked then
      raise exception 'Availability slot is already booked'
        using errcode = '23505';
    end if;

    if new.scheduled_start is null then
      new.scheduled_start := v_slot.starts_at;
    elsif new.scheduled_start <> v_slot.starts_at then
      raise exception 'scheduled_start must match the selected availability slot'
        using errcode = '22023';
    end if;

    if new.scheduled_end is null then
      new.scheduled_end := v_slot.ends_at;
    elsif new.scheduled_end <> v_slot.ends_at then
      raise exception 'scheduled_end must match the selected availability slot'
        using errcode = '22023';
    end if;
  else
    if new.scheduled_start is null or new.scheduled_end is null then
      raise exception 'scheduled_start and scheduled_end are required'
        using errcode = '22023';
    end if;

    if new.scheduled_end <= new.scheduled_start then
      raise exception 'scheduled_end must be after scheduled_start'
        using errcode = '22023';
    end if;

    v_epoch_diff := extract(epoch from (new.scheduled_end - new.scheduled_start))::bigint;
    if v_epoch_diff < 1800 or mod(v_epoch_diff, 1800) <> 0 then
      raise exception 'Booking duration must be in 30-minute increments (minimum 30 minutes)'
        using errcode = '22023';
    end if;

    if mod(extract(epoch from new.scheduled_start)::bigint, 1800) <> 0 then
      raise exception 'Booking start time must align to a 30-minute increment'
        using errcode = '22023';
    end if;
  end if;

  if new.status not in ('cancelled', 'declined') then
    if exists (
      select 1
      from public.bookings b
      where b.helper_id = new.helper_id
        and b.status not in ('cancelled', 'declined')
        and tstzrange(b.scheduled_start, b.scheduled_end, '[)')
            && tstzrange(new.scheduled_start, new.scheduled_end, '[)')
    ) then
      raise exception 'Selected time overlaps an existing booking'
        using errcode = '23505';
    end if;

    if new.availability_slot_id is not null then
      update public.helper_availability_slots
      set is_booked = true
      where id = new.availability_slot_id;
    end if;
  end if;

  v_duration_minutes := round(extract(epoch from (new.scheduled_end - new.scheduled_start)) / 60.0)::integer;
  if v_duration_minutes < 30 or v_duration_minutes % 30 <> 0 then
    raise exception 'Booking duration must be in 30-minute increments (minimum 30 minutes)'
      using errcode = '22023';
  end if;
  new.duration_minutes := v_duration_minutes;

  v_hourly_rate := coalesce(v_hs_price, v_service_default_rate, v_helper_rate);
  if v_hourly_rate is null then
    raise exception 'Unable to determine hourly rate for assistant service'
      using errcode = '22023';
  end if;

  select commission_rate_bps
  into v_commission_bps
  from public.platform_settings
  where id = 1;
  v_commission_bps := coalesce(v_commission_bps, 1500);

  if not v_is_privileged then
    new.hourly_rate_krw := v_hourly_rate;
    new.quoted_price_krw := round((v_hourly_rate::numeric * v_duration_minutes::numeric) / 60.0)::integer;
    new.commission_rate_bps := v_commission_bps;
    new.commission_amount_krw := round((new.quoted_price_krw::numeric * v_commission_bps::numeric) / 10000.0)::integer;
    new.assistant_payout_krw := greatest(0, new.quoted_price_krw - new.commission_amount_krw);
    new.paid_at := null;
    new.toss_payment_key := null;
    new.cancelled_at := null;
    new.cancellation_reason := null;
    new.payout_status := 'pending';
    new.payout_completed_at := null;
    new.refund_status := 'none';
    new.refunded_at := null;
    new.proposed_start := null;
    new.proposed_end := null;
    new.proposed_by := null;
    new.proposal_note := null;
    new.completed_at := null;
  else
    new.hourly_rate_krw := coalesce(new.hourly_rate_krw, v_hourly_rate);
    if new.quoted_price_krw is null then
      new.quoted_price_krw := round((new.hourly_rate_krw::numeric * v_duration_minutes::numeric) / 60.0)::integer;
    end if;
    new.commission_rate_bps := coalesce(new.commission_rate_bps, v_commission_bps);
    new.commission_amount_krw := round((new.quoted_price_krw::numeric * new.commission_rate_bps::numeric) / 10000.0)::integer;
    new.assistant_payout_krw := greatest(0, new.quoted_price_krw - new.commission_amount_krw);
  end if;

  return new;
end;
$$;

create or replace function public.handle_booking_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor_id uuid;
  v_is_privileged boolean;
  v_accepting_proposal boolean;
  v_clearing_proposal boolean;
  v_proposal_changed boolean;
  v_epoch_diff bigint;
  v_duration_minutes integer;
  v_hourly_rate integer;
begin
  v_is_privileged := coalesce(auth.role(), '') = 'service_role'
    or (coalesce(auth.role(), '') = '' and session_user in ('postgres', 'supabase_admin'));

  if not v_is_privileged then
    if new.seeker_id is distinct from old.seeker_id
      or new.helper_id is distinct from old.helper_id
      or new.service_id is distinct from old.service_id
      or new.helper_service_id is distinct from old.helper_service_id
      or new.availability_slot_id is distinct from old.availability_slot_id
      or new.meeting_mode is distinct from old.meeting_mode
      or new.currency is distinct from old.currency
      or new.payment_method is distinct from old.payment_method
      or new.reference_code is distinct from old.reference_code
      or new.hourly_rate_krw is distinct from old.hourly_rate_krw
      or new.commission_rate_bps is distinct from old.commission_rate_bps
      or new.payment_status is distinct from old.payment_status
      or new.paid_at is distinct from old.paid_at
      or new.toss_payment_key is distinct from old.toss_payment_key
      or new.payout_status is distinct from old.payout_status
      or new.payout_completed_at is distinct from old.payout_completed_at
      or new.refund_status is distinct from old.refund_status
      or new.refunded_at is distinct from old.refunded_at
      or new.completed_at is distinct from old.completed_at
    then
      raise exception 'Protected booking or financial fields cannot be modified'
        using errcode = '42501';
    end if;

    if old.status in ('cancelled', 'declined', 'completed')
      and new.status is distinct from old.status
    then
      raise exception 'Terminal booking status cannot be changed'
        using errcode = '42501';
    end if;

    v_actor_id := public.current_profile_id();
    v_proposal_changed := (
      new.proposed_start is distinct from old.proposed_start
      or new.proposed_end is distinct from old.proposed_end
      or new.proposed_by is distinct from old.proposed_by
      or new.proposal_note is distinct from old.proposal_note
    );
    v_clearing_proposal := (
      new.proposed_start is null
      and new.proposed_end is null
      and new.proposed_by is null
      and new.proposal_note is null
    );

    if v_actor_id = old.seeker_id and v_actor_id <> old.helper_id then
      v_accepting_proposal := (
        old.proposed_by = 'assistant'
        and old.proposed_start is not null
        and old.proposed_end is not null
        and new.scheduled_start = old.proposed_start
        and new.scheduled_end = old.proposed_end
      );

      if v_accepting_proposal then
        if old.status not in ('pending', 'confirmed') then
          raise exception 'Time proposals can only be accepted on pending or confirmed bookings'
            using errcode = '42501';
        end if;

        perform pg_advisory_xact_lock(hashtext(old.helper_id::text));

        if exists (
          select 1
          from public.bookings b
          where b.helper_id = old.helper_id
            and b.id <> old.id
            and b.status not in ('cancelled', 'declined')
            and tstzrange(b.scheduled_start, b.scheduled_end, '[)')
                && tstzrange(new.scheduled_start, new.scheduled_end, '[)')
        ) then
          raise exception 'Proposed time overlaps another active booking'
            using errcode = '23505';
        end if;

        v_duration_minutes := round(extract(epoch from (new.scheduled_end - new.scheduled_start)) / 60.0)::integer;
        v_hourly_rate := coalesce(
          old.hourly_rate_krw,
          round((old.quoted_price_krw::numeric * 60.0) / greatest(old.duration_minutes, 30))::integer
        );

        new.duration_minutes := v_duration_minutes;
        new.quoted_price_krw := round((v_hourly_rate::numeric * v_duration_minutes::numeric) / 60.0)::integer;
        new.commission_amount_krw := round((new.quoted_price_krw::numeric * old.commission_rate_bps::numeric) / 10000.0)::integer;
        new.assistant_payout_krw := greatest(0, new.quoted_price_krw - new.commission_amount_krw);
        new.proposed_start := null;
        new.proposed_end := null;
        new.proposed_by := null;
        new.proposal_note := null;
        new.status := 'confirmed';
      else
        if new.scheduled_start is distinct from old.scheduled_start
          or new.scheduled_end is distinct from old.scheduled_end
          or new.duration_minutes is distinct from old.duration_minutes
          or new.quoted_price_krw is distinct from old.quoted_price_krw
          or new.commission_amount_krw is distinct from old.commission_amount_krw
          or new.assistant_payout_krw is distinct from old.assistant_payout_krw
        then
          raise exception 'Clients cannot directly edit booking schedule or pricing'
            using errcode = '42501';
        end if;

        if v_proposal_changed and not (old.proposed_by = 'assistant' and v_clearing_proposal) then
          raise exception 'Clients may only accept or decline an assistant time proposal'
            using errcode = '42501';
        end if;

        if new.status is distinct from old.status then
          if new.status <> 'cancelled' or old.status not in ('pending', 'confirmed') then
            raise exception 'Clients may only cancel pending or confirmed bookings'
              using errcode = '42501';
          end if;
        end if;

        if (new.seeker_notes is distinct from old.seeker_notes
            or new.meeting_location is distinct from old.meeting_location)
          and old.status <> 'pending'
        then
          raise exception 'Booking notes and meeting location can only be edited while pending'
            using errcode = '42501';
        end if;
      end if;
    elsif v_actor_id = old.helper_id then
      if new.scheduled_start is distinct from old.scheduled_start
        or new.scheduled_end is distinct from old.scheduled_end
        or new.duration_minutes is distinct from old.duration_minutes
        or new.quoted_price_krw is distinct from old.quoted_price_krw
        or new.commission_amount_krw is distinct from old.commission_amount_krw
        or new.assistant_payout_krw is distinct from old.assistant_payout_krw
        or new.seeker_notes is distinct from old.seeker_notes
        or new.meeting_location is distinct from old.meeting_location
      then
        raise exception 'Assistants cannot directly edit booking schedule, notes, or pricing'
          using errcode = '42501';
      end if;

      if new.status is distinct from old.status then
        if old.status = 'pending' and new.status in ('confirmed', 'declined') then
          null;
        elsif old.status = 'confirmed' and new.status in ('cancelled', 'in_progress', 'completed') then
          null;
        elsif old.status = 'in_progress' and new.status = 'completed' then
          null;
        else
          raise exception 'Invalid assistant booking status transition from % to %', old.status, new.status
            using errcode = '42501';
        end if;

        if new.status = 'completed' and now() < old.scheduled_end then
          raise exception 'Booking can only be marked completed after its scheduled end time'
            using errcode = '22023';
        end if;
      end if;

      if v_proposal_changed then
        if old.status not in ('pending', 'confirmed') or new.status not in ('pending', 'confirmed') then
          raise exception 'Alternative times can only be proposed while booking is pending or confirmed'
            using errcode = '42501';
        end if;

        if not v_clearing_proposal then
          new.proposed_by := 'assistant';

          if new.proposed_start is null or new.proposed_end is null or new.proposed_end <= new.proposed_start then
            raise exception 'Proposed start and end times must form a valid range'
              using errcode = '22023';
          end if;

          v_epoch_diff := extract(epoch from (new.proposed_end - new.proposed_start))::bigint;
          if v_epoch_diff < 1800 or mod(v_epoch_diff, 1800) <> 0
            or mod(extract(epoch from new.proposed_start)::bigint, 1800) <> 0
          then
            raise exception 'Proposed time must use 30-minute increments (minimum 30 minutes)'
              using errcode = '22023';
          end if;

          perform pg_advisory_xact_lock(hashtext(old.helper_id::text));

          if exists (
            select 1
            from public.bookings b
            where b.helper_id = old.helper_id
              and b.id <> old.id
              and b.status not in ('cancelled', 'declined')
              and tstzrange(b.scheduled_start, b.scheduled_end, '[)')
                  && tstzrange(new.proposed_start, new.proposed_end, '[)')
          ) then
            raise exception 'Proposed time overlaps an existing active booking'
              using errcode = '23505';
          end if;
        end if;
      end if;
    else
      raise exception 'Not authorized to update this booking'
        using errcode = '42501';
    end if;
  else
    if new.payout_status = 'completed' and old.payout_status is distinct from 'completed' then
      if new.status <> 'completed' or new.payment_status <> 'confirmed' then
        raise exception 'Payout can only be marked completed when booking is completed and payment is confirmed'
          using errcode = '22023';
      end if;
      new.payout_completed_at := coalesce(new.payout_completed_at, now());
    end if;

    if new.refund_status = 'refunded' and old.refund_status is distinct from 'refunded' then
      new.refunded_at := coalesce(new.refunded_at, now());
      if new.payment_status = 'confirmed' then
        new.payment_status := 'refunded';
      end if;
    end if;
  end if;

  if new.payment_status = 'confirmed'
    and old.payment_status <> 'confirmed'
    and new.paid_at is null
  then
    new.paid_at := now();
  end if;

  if new.status = 'completed' and old.status <> 'completed' then
    new.completed_at := coalesce(new.completed_at, now());
  end if;

  if new.status = 'completed'
    and new.payment_status = 'confirmed'
    and new.payout_status = 'pending'
  then
    new.payout_status := 'eligible';
  end if;

  if new.status in ('cancelled', 'declined')
    and old.status not in ('cancelled', 'declined')
  then
    new.cancelled_at := coalesce(new.cancelled_at, now());
    new.proposed_start := null;
    new.proposed_end := null;
    new.proposed_by := null;
    new.proposal_note := null;

    if new.payout_status in ('pending', 'eligible') then
      new.payout_status := 'not_applicable';
    end if;

    if new.payment_status = 'confirmed' and new.refund_status = 'none' then
      new.refund_status := 'requested';
    end if;

    if new.availability_slot_id is not null then
      update public.helper_availability_slots
      set is_booked = false
      where id = new.availability_slot_id;
    end if;
  end if;

  return new;
end;
$$;

-- ============================================================================
-- 9. Post-approval assistant profile setup RPC (publishes into marketplace)
-- ============================================================================
create or replace function public.complete_assistant_profile_setup(p_payload jsonb default '{}'::jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid;
  v_profile public.profiles%rowtype;
  v_app public.assistant_applications%rowtype;
  v_display_name text;
  v_tagline text;
  v_bio text;
  v_country text;
  v_city text;
  v_area text;
  v_languages text[];
  v_avatar_url text;
  v_public_lat double precision;
  v_public_lng double precision;
  v_public_label text;
  v_radius_km integer;
  v_availability_summary text;
  v_slug text;
  v_services_json jsonb;
  v_avail_json jsonb;
  v_excl_json jsonb;
  v_item jsonb;
  v_service_id uuid;
  v_service_default_rate integer;
  v_rate integer;
  v_modes public.meeting_mode[];
  v_min_rate integer;
  v_selected_ids uuid[] := '{}'::uuid[];
  v_day integer;
  v_start_min integer;
  v_end_min integer;
  v_excl_date date;
  v_published_at timestamptz := now();
begin
  v_uid := auth.uid();
  if v_uid is null or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = true then
    raise exception 'Sign in with a verified account to complete assistant setup'
      using errcode = '42501';
  end if;

  select *
  into v_profile
  from public.profiles
  where auth_user_id = v_uid
  for update;

  if not found then
    raise exception 'User profile not found'
      using errcode = '22023';
  end if;

  select *
  into v_app
  from public.assistant_applications
  where auth_user_id = v_uid
  for update;

  if not found or v_app.status <> 'approved' or v_profile.assistant_status <> 'approved_setup_required' then
    raise exception 'Assistant application must be approved before completing profile setup'
      using errcode = '42501';
  end if;

  v_display_name := coalesce(
    nullif(btrim(p_payload->>'display_name'), ''),
    nullif(btrim(v_app.full_name), ''),
    v_profile.display_name
  );
  v_tagline := nullif(btrim(p_payload->>'tagline'), '');
  v_bio := coalesce(
    nullif(btrim(p_payload->>'bio'), ''),
    nullif(btrim(v_app.bio), '')
  );

  if public.count_words(v_bio) > 200 then
    raise exception 'Public bio must be 200 words or fewer'
      using errcode = '22023';
  end if;

  v_country := coalesce(
    nullif(btrim(p_payload->>'country'), ''),
    nullif(btrim(v_app.nationality), ''),
    v_profile.country
  );
  v_city := coalesce(
    nullif(btrim(p_payload->>'city'), ''),
    v_profile.city,
    'Busan'
  );
  v_public_label := coalesce(
    nullif(btrim(p_payload->>'public_area_label'), ''),
    nullif(btrim(v_app.public_area_label), ''),
    nullif(btrim(v_profile.area), ''),
    v_city
  );
  v_area := coalesce(
    nullif(btrim(p_payload->>'area'), ''),
    v_public_label
  );

  if jsonb_typeof(p_payload->'languages') = 'array' and jsonb_array_length(p_payload->'languages') > 0 then
    select array_agg(distinct btrim(elem))
    into v_languages
    from jsonb_array_elements_text(p_payload->'languages') as elem
    where btrim(elem) <> '';
  end if;

  if v_languages is null or array_length(v_languages, 1) is null then
    v_languages := case
      when array_length(v_app.languages, 1) > 0 then v_app.languages
      else v_profile.languages
    end;
  end if;

  v_avatar_url := coalesce(
    nullif(btrim(p_payload->>'avatar_url'), ''),
    nullif(btrim(v_app.avatar_url), ''),
    v_profile.avatar_url
  );
  v_public_lat := coalesce(
    nullif(p_payload->>'public_area_lat', '')::double precision,
    v_app.public_area_lat
  );
  v_public_lng := coalesce(
    nullif(p_payload->>'public_area_lng', '')::double precision,
    v_app.public_area_lng
  );
  v_radius_km := coalesce(
    nullif(p_payload->>'operating_radius_km', '')::integer,
    v_app.operating_radius_km,
    10
  );

  if v_radius_km not in (5, 10, 20, 30, 50) then
    raise exception 'Operating radius must be 5, 10, 20, 30, or 50 km'
      using errcode = '22023';
  end if;

  v_availability_summary := coalesce(
    nullif(btrim(p_payload->>'availability_summary'), ''),
    'Available this week'
  );

  v_slug := coalesce(
    v_profile.slug,
    coalesce(
      nullif(trim(both '-' from lower(regexp_replace(v_display_name, '[^a-zA-Z0-9]+', '-', 'g'))), ''),
      'assistant'
    ) || '-' || substr(replace(v_profile.id::text, '-', ''), 1, 6)
  );

  -- Populate helper_services from approved application services & admin/default rates
  v_services_json := coalesce(v_app.selected_services, '[]'::jsonb);
  if jsonb_typeof(v_services_json) = 'array' then
    for v_item in select * from jsonb_array_elements(v_services_json)
    loop
      v_service_id := nullif(v_item->>'service_id', '')::uuid;
      if v_service_id is null then
        continue;
      end if;

      select default_hourly_rate_krw
      into v_service_default_rate
      from public.services
      where id = v_service_id
        and is_active = true;

      if not found then
        continue;
      end if;

      v_rate := coalesce(
        nullif(v_item->>'assigned_hourly_rate_krw', '')::integer,
        v_service_default_rate,
        20000
      );

      if jsonb_typeof(v_item->'meeting_modes') = 'array' and jsonb_array_length(v_item->'meeting_modes') > 0 then
        select array_agg(elem::public.meeting_mode)
        into v_modes
        from jsonb_array_elements_text(v_item->'meeting_modes') as elem
        where elem in ('in_person', 'video', 'chat');
      else
        v_modes := null;
      end if;

      if v_modes is null or array_length(v_modes, 1) is null then
        v_modes := array['in_person']::public.meeting_mode[];
      end if;

      insert into public.helper_services (
        helper_id,
        service_id,
        price_krw,
        duration_minutes,
        meeting_modes,
        notes,
        is_active
      )
      values (
        v_profile.id,
        v_service_id,
        v_rate,
        60,
        v_modes,
        nullif(btrim(v_item->>'notes'), ''),
        true
      )
      on conflict (helper_id, service_id) do update
      set
        price_krw = excluded.price_krw,
        meeting_modes = excluded.meeting_modes,
        notes = excluded.notes,
        is_active = true;

      v_selected_ids := array_append(v_selected_ids, v_service_id);
      if v_min_rate is null or v_rate < v_min_rate then
        v_min_rate := v_rate;
      end if;
    end loop;
  end if;

  if array_length(v_selected_ids, 1) is not null then
    update public.helper_services
    set is_active = false
    where helper_id = v_profile.id
      and not (service_id = any(v_selected_ids));
  end if;

  -- Populate weekly availability
  v_avail_json := case
    when jsonb_typeof(p_payload->'weekly_availability') = 'array' then p_payload->'weekly_availability'
    else coalesce(v_app.weekly_availability, '[]'::jsonb)
  end;

  delete from public.assistant_weekly_availability where helper_id = v_profile.id;
  if jsonb_typeof(v_avail_json) = 'array' then
    for v_item in select * from jsonb_array_elements(v_avail_json)
    loop
      v_day := nullif(v_item->>'day_of_week', '')::integer;
      v_start_min := nullif(v_item->>'start_minute', '')::integer;
      v_end_min := nullif(v_item->>'end_minute', '')::integer;

      if v_day is null or v_start_min is null or v_end_min is null then
        continue;
      end if;

      if v_day < 0 or v_day > 6
        or v_start_min < 0 or v_start_min > 1410 or v_start_min % 30 <> 0
        or v_end_min < 30 or v_end_min > 1440 or v_end_min % 30 <> 0
        or v_end_min <= v_start_min
      then
        raise exception 'Invalid weekly availability range'
          using errcode = '22023';
      end if;

      insert into public.assistant_weekly_availability (
        helper_id,
        day_of_week,
        start_minute,
        end_minute,
        is_active
      )
      values (v_profile.id, v_day, v_start_min, v_end_min, true)
      on conflict (helper_id, day_of_week, start_minute, end_minute) do update
      set is_active = true;
    end loop;
  end if;

  -- Populate date exclusions
  v_excl_json := case
    when jsonb_typeof(p_payload->'date_exclusions') = 'array' then p_payload->'date_exclusions'
    else coalesce(v_app.date_exclusions, '[]'::jsonb)
  end;

  delete from public.assistant_date_exclusions where helper_id = v_profile.id;
  if jsonb_typeof(v_excl_json) = 'array' then
    for v_item in select * from jsonb_array_elements(v_excl_json)
    loop
      if jsonb_typeof(v_item) = 'string' then
        v_excl_date := nullif(btrim(v_item #>> '{}'), '')::date;
        if v_excl_date is not null then
          insert into public.assistant_date_exclusions (helper_id, excluded_date)
          values (v_profile.id, v_excl_date)
          on conflict (helper_id, excluded_date) do nothing;
        end if;
      elsif jsonb_typeof(v_item) = 'object' then
        v_excl_date := nullif(btrim(coalesce(v_item->>'excluded_date', v_item->>'date')), '')::date;
        if v_excl_date is not null then
          insert into public.assistant_date_exclusions (helper_id, excluded_date, reason)
          values (v_profile.id, v_excl_date, nullif(btrim(v_item->>'reason'), ''))
          on conflict (helper_id, excluded_date) do update
          set reason = excluded.reason;
        end if;
      end if;
    end loop;
  end if;

  -- Publish assistant profile into marketplace
  perform set_config('kassist.trusted_profile_write', 'on', true);
  update public.profiles
  set
    display_name = v_display_name,
    slug = v_slug,
    tagline = v_tagline,
    bio = v_bio,
    country = v_country,
    city = v_city,
    area = v_area,
    languages = v_languages,
    preferred_language = coalesce(v_languages[1], preferred_language),
    avatar_url = v_avatar_url,
    public_area_lat = v_public_lat,
    public_area_lng = v_public_lng,
    public_area_label = v_public_label,
    operating_radius_km = v_radius_km,
    hourly_rate_krw = coalesce(v_min_rate, hourly_rate_krw, 20000),
    availability_summary = v_availability_summary,
    role = 'helper',
    is_active = true,
    assistant_status = 'active',
    profile_published_at = v_published_at
  where id = v_profile.id;
  perform set_config('kassist.trusted_profile_write', '', true);

  return jsonb_build_object(
    'profile_id', v_profile.id,
    'assistant_status', 'active',
    'profile_published_at', v_published_at
  );
end;
$$;

revoke all on function public.complete_assistant_profile_setup(jsonb) from public, anon;
grant execute on function public.complete_assistant_profile_setup(jsonb) to authenticated;
