-- K-Assist booking schema migration
-- Enums, 5 core tables, helper functions/triggers, indexes, and RLS policies

-- 1. Enums
create type public.profile_role as enum ('seeker', 'helper');
create type public.booking_status as enum (
  'pending',
  'confirmed',
  'in_progress',
  'completed',
  'cancelled',
  'declined'
);
create type public.payment_method as enum ('bank_transfer', 'toss');
create type public.payment_status as enum ('pending', 'confirmed', 'failed', 'refunded');
create type public.meeting_mode as enum ('in_person', 'video', 'chat');

-- 2. Tables
create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique references auth.users(id) on delete set null,
  slug text unique,
  role public.profile_role not null default 'seeker',
  display_name text not null,
  preferred_language text not null default 'English',
  languages text[] not null default array['English']::text[],
  country text,
  city text not null default 'Busan',
  area text,
  tagline text,
  bio text,
  avatar_url text,
  accent_color text,
  hourly_rate_krw integer check (hourly_rate_krw is null or hourly_rate_krw >= 0),
  availability_summary text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  category text not null,
  description text not null,
  icon_name text not null,
  default_duration_minutes integer not null default 60 check (default_duration_minutes > 0),
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.helper_services (
  id uuid primary key default gen_random_uuid(),
  helper_id uuid not null references public.profiles(id) on delete cascade,
  service_id uuid not null references public.services(id) on delete cascade,
  price_krw integer not null check (price_krw >= 0),
  duration_minutes integer not null default 60 check (duration_minutes > 0),
  meeting_modes public.meeting_mode[] not null default array['in_person']::public.meeting_mode[],
  notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (helper_id, service_id)
);

create table public.helper_availability_slots (
  id uuid primary key default gen_random_uuid(),
  helper_id uuid not null references public.profiles(id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  timezone text not null default 'Asia/Seoul',
  is_booked boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at),
  unique (helper_id, starts_at, ends_at)
);

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  reference_code text not null unique default ('KA-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6))),
  seeker_id uuid not null references public.profiles(id) on delete restrict,
  helper_id uuid not null references public.profiles(id) on delete restrict,
  service_id uuid not null references public.services(id) on delete restrict,
  helper_service_id uuid references public.helper_services(id) on delete set null,
  availability_slot_id uuid references public.helper_availability_slots(id) on delete set null,
  scheduled_start timestamptz not null,
  scheduled_end timestamptz not null,
  meeting_mode public.meeting_mode not null default 'in_person',
  meeting_location text,
  seeker_notes text,
  status public.booking_status not null default 'pending',
  quoted_price_krw integer not null check (quoted_price_krw >= 0),
  currency text not null default 'KRW' check (currency = 'KRW'),
  payment_method public.payment_method not null default 'bank_transfer',
  payment_status public.payment_status not null default 'pending',
  payment_reference text,
  toss_payment_key text,
  paid_at timestamptz,
  cancelled_at timestamptz,
  cancellation_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (scheduled_end > scheduled_start),
  check (seeker_id <> helper_id)
);

-- 3. Indexes
create unique index bookings_active_slot_unique
  on public.bookings (availability_slot_id)
  where availability_slot_id is not null and status not in ('cancelled', 'declined');

create index profiles_active_role_idx
  on public.profiles (role)
  where is_active;

create index helper_services_helper_id_idx
  on public.helper_services (helper_id);

create index helper_services_service_id_idx
  on public.helper_services (service_id);

create index helper_availability_slots_open_idx
  on public.helper_availability_slots (helper_id, starts_at)
  where not is_booked;

create index bookings_seeker_created_idx
  on public.bookings (seeker_id, created_at desc);

create index bookings_helper_scheduled_idx
  on public.bookings (helper_id, scheduled_start);

-- 4. Functions & Triggers
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create trigger services_set_updated_at
  before update on public.services
  for each row execute function public.set_updated_at();

create trigger helper_services_set_updated_at
  before update on public.helper_services
  for each row execute function public.set_updated_at();

create trigger helper_availability_slots_set_updated_at
  before update on public.helper_availability_slots
  for each row execute function public.set_updated_at();

create trigger bookings_set_updated_at
  before update on public.bookings
  for each row execute function public.set_updated_at();

create or replace function public.current_profile_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id
  from public.profiles
  where auth_user_id = auth.uid()
  limit 1;
$$;

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_display_name text;
  v_preferred_language text;
  v_languages text[];
  v_city text;
begin
  v_display_name := coalesce(nullif(trim(new.raw_user_meta_data->>'display_name'), ''), 'Guest');
  v_preferred_language := coalesce(nullif(trim(new.raw_user_meta_data->>'preferred_language'), ''), 'English');
  v_city := coalesce(nullif(trim(new.raw_user_meta_data->>'city'), ''), 'Busan');

  if jsonb_typeof(new.raw_user_meta_data->'languages') = 'array' then
    select array_agg(elem)
    into v_languages
    from jsonb_array_elements_text(new.raw_user_meta_data->'languages') as elem;
  end if;

  if v_languages is null or array_length(v_languages, 1) is null then
    v_languages := array[v_preferred_language];
  end if;

  insert into public.profiles (
    id,
    auth_user_id,
    role,
    display_name,
    preferred_language,
    languages,
    city
  )
  values (
    new.id,
    new.id,
    'seeker',
    v_display_name,
    v_preferred_language,
    v_languages,
    v_city
  )
  on conflict (auth_user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

create or replace function public.prepare_booking_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_helper_rate integer;
  v_hs_id uuid;
  v_hs_price integer;
  v_slot record;
begin
  if new.seeker_id is null then
    new.seeker_id := public.current_profile_id();
  end if;

  select hourly_rate_krw
  into v_helper_rate
  from public.profiles
  where id = new.helper_id
    and role = 'helper'
    and is_active = true;

  if not found then
    raise exception 'Selected helper is not active or does not exist'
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
      raise exception 'Selected helper service does not match helper and service'
        using errcode = '22023';
    end if;
  end if;

  if new.quoted_price_krw is null then
    new.quoted_price_krw := coalesce(v_hs_price, v_helper_rate);
  end if;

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
      raise exception 'Availability slot does not belong to the selected helper'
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

    if new.status not in ('cancelled', 'declined') then
      update public.helper_availability_slots
      set is_booked = true
      where id = new.availability_slot_id;
    end if;
  end if;

  return new;
end;
$$;

create trigger bookings_prepare_insert
  before insert on public.bookings
  for each row execute function public.prepare_booking_insert();

create or replace function public.handle_booking_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor_id uuid;
  v_is_privileged boolean;
begin
  v_is_privileged := coalesce(auth.role(), '') = 'service_role'
    or (coalesce(auth.role(), '') = '' and session_user in ('postgres', 'supabase_admin'));

  if not v_is_privileged then
    if new.seeker_id is distinct from old.seeker_id
      or new.helper_id is distinct from old.helper_id
      or new.service_id is distinct from old.service_id
      or new.availability_slot_id is distinct from old.availability_slot_id
      or new.quoted_price_krw is distinct from old.quoted_price_krw
      or new.currency is distinct from old.currency
      or new.reference_code is distinct from old.reference_code
    then
      raise exception 'Immutable booking fields cannot be modified'
        using errcode = '42501';
    end if;

    v_actor_id := public.current_profile_id();

    if v_actor_id = old.seeker_id and v_actor_id <> old.helper_id then
      if new.payment_status is distinct from old.payment_status
        or new.paid_at is distinct from old.paid_at
        or new.toss_payment_key is distinct from old.toss_payment_key
      then
        raise exception 'Seekers cannot modify payment confirmation fields'
          using errcode = '42501';
      end if;

      if new.status is distinct from old.status then
        if new.status <> 'cancelled' or old.status not in ('pending', 'confirmed') then
          raise exception 'Seekers may only cancel pending or confirmed bookings'
            using errcode = '42501';
        end if;
      end if;

      if (new.seeker_notes is distinct from old.seeker_notes
          or new.meeting_location is distinct from old.meeting_location)
        and old.status <> 'pending'
      then
        raise exception 'Seeker notes and meeting location can only be edited while pending'
          using errcode = '42501';
      end if;
    elsif v_actor_id = old.helper_id then
      if new.status is distinct from old.status
        and new.status not in ('confirmed', 'declined', 'in_progress', 'completed', 'cancelled')
      then
        raise exception 'Invalid helper status transition'
          using errcode = '42501';
      end if;

      if new.payment_status is distinct from old.payment_status
        and new.payment_status <> 'confirmed'
      then
        raise exception 'Helpers may only confirm payment status'
          using errcode = '42501';
      end if;
    else
      raise exception 'Not authorized to update this booking'
        using errcode = '42501';
    end if;
  end if;

  if new.payment_status = 'confirmed'
    and old.payment_status <> 'confirmed'
    and new.paid_at is null
  then
    new.paid_at := now();
  end if;

  if new.status in ('cancelled', 'declined')
    and old.status not in ('cancelled', 'declined')
  then
    new.cancelled_at := coalesce(new.cancelled_at, now());
    if new.availability_slot_id is not null then
      update public.helper_availability_slots
      set is_booked = false
      where id = new.availability_slot_id;
    end if;
  end if;

  return new;
end;
$$;

create trigger bookings_handle_update
  before update on public.bookings
  for each row execute function public.handle_booking_update();

-- 5. Row Level Security
alter table public.profiles enable row level security;
alter table public.services enable row level security;
alter table public.helper_services enable row level security;
alter table public.helper_availability_slots enable row level security;
alter table public.bookings enable row level security;

-- profiles policies
create policy profiles_select
  on public.profiles
  for select
  to anon, authenticated
  using (
    (role = 'helper' and is_active = true)
    or (auth_user_id = auth.uid())
    or (
      exists (
        select 1
        from public.bookings b
        where b.seeker_id = profiles.id
          and b.helper_id = public.current_profile_id()
      )
    )
  );

create policy profiles_insert_own
  on public.profiles
  for insert
  to authenticated
  with check (auth_user_id = auth.uid() and role = 'seeker');

create policy profiles_update_own
  on public.profiles
  for update
  to authenticated
  using (auth_user_id = auth.uid())
  with check (auth_user_id = auth.uid());

-- services policies
create policy services_select_active
  on public.services
  for select
  to anon, authenticated
  using (is_active = true);

-- helper_services policies
create policy helper_services_select_active
  on public.helper_services
  for select
  to anon, authenticated
  using (is_active = true);

create policy helper_services_insert_own
  on public.helper_services
  for insert
  to authenticated
  with check (helper_id = public.current_profile_id());

create policy helper_services_update_own
  on public.helper_services
  for update
  to authenticated
  using (helper_id = public.current_profile_id())
  with check (helper_id = public.current_profile_id());

create policy helper_services_delete_own
  on public.helper_services
  for delete
  to authenticated
  using (helper_id = public.current_profile_id());

-- helper_availability_slots policies
create policy helper_availability_slots_select
  on public.helper_availability_slots
  for select
  to anon, authenticated
  using (true);

create policy helper_availability_slots_insert_own
  on public.helper_availability_slots
  for insert
  to authenticated
  with check (helper_id = public.current_profile_id());

create policy helper_availability_slots_update_own
  on public.helper_availability_slots
  for update
  to authenticated
  using (helper_id = public.current_profile_id())
  with check (helper_id = public.current_profile_id());

create policy helper_availability_slots_delete_own
  on public.helper_availability_slots
  for delete
  to authenticated
  using (helper_id = public.current_profile_id());

-- bookings policies
create policy bookings_select_participant
  on public.bookings
  for select
  to authenticated
  using (
    seeker_id = public.current_profile_id()
    or helper_id = public.current_profile_id()
  );

create policy bookings_insert_seeker
  on public.bookings
  for insert
  to authenticated
  with check (
    seeker_id = public.current_profile_id()
    and status = 'pending'
    and payment_status = 'pending'
  );

create policy bookings_update_participant
  on public.bookings
  for update
  to authenticated
  using (
    seeker_id = public.current_profile_id()
    or helper_id = public.current_profile_id()
  )
  with check (
    seeker_id = public.current_profile_id()
    or helper_id = public.current_profile_id()
  );
