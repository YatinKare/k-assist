-- Harden profile role protection, server-authoritative booking pricing,
-- immutable booking fields, terminal state transitions, and helper-role RLS checks.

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
    or (coalesce(auth.role(), '') = '' and session_user in ('postgres', 'supabase_admin'));

  if not v_is_privileged then
    if new.id is distinct from old.id
      or new.auth_user_id is distinct from old.auth_user_id
      or new.role is distinct from old.role
    then
      raise exception 'Profile identity and role cannot be modified by users'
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

create or replace function public.prepare_booking_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_is_privileged boolean;
  v_helper_rate integer;
  v_hs_id uuid;
  v_hs_price integer;
  v_slot record;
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

    if not found and not v_is_privileged then
      raise exception 'Selected helper does not actively offer this service'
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
      raise exception 'Selected helper service does not match helper and service'
        using errcode = '22023';
    end if;
  end if;

  if not v_is_privileged then
    new.quoted_price_krw := coalesce(v_hs_price, v_helper_rate);
    if new.quoted_price_krw is null then
      raise exception 'Unable to determine booking price for helper service'
        using errcode = '22023';
    end if;
    new.paid_at := null;
    new.toss_payment_key := null;
    new.cancelled_at := null;
    new.cancellation_reason := null;
  elsif new.quoted_price_krw is null then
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
      or new.helper_service_id is distinct from old.helper_service_id
      or new.availability_slot_id is distinct from old.availability_slot_id
      or new.scheduled_start is distinct from old.scheduled_start
      or new.scheduled_end is distinct from old.scheduled_end
      or new.meeting_mode is distinct from old.meeting_mode
      or new.quoted_price_krw is distinct from old.quoted_price_krw
      or new.currency is distinct from old.currency
      or new.payment_method is distinct from old.payment_method
      or new.reference_code is distinct from old.reference_code
    then
      raise exception 'Immutable booking fields cannot be modified'
        using errcode = '42501';
    end if;

    if old.status in ('cancelled', 'declined', 'completed')
      and new.status is distinct from old.status
    then
      raise exception 'Terminal booking status cannot be changed'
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

-- Tighten helper write policies to require an active helper profile
drop policy if exists helper_services_insert_own on public.helper_services;
create policy helper_services_insert_own
  on public.helper_services
  for insert
  to authenticated
  with check (
    helper_id = public.current_profile_id()
    and public.is_current_profile_helper()
  );

drop policy if exists helper_services_update_own on public.helper_services;
create policy helper_services_update_own
  on public.helper_services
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

drop policy if exists helper_services_delete_own on public.helper_services;
create policy helper_services_delete_own
  on public.helper_services
  for delete
  to authenticated
  using (
    helper_id = public.current_profile_id()
    and public.is_current_profile_helper()
  );

drop policy if exists helper_availability_slots_insert_own on public.helper_availability_slots;
create policy helper_availability_slots_insert_own
  on public.helper_availability_slots
  for insert
  to authenticated
  with check (
    helper_id = public.current_profile_id()
    and public.is_current_profile_helper()
  );

drop policy if exists helper_availability_slots_update_own on public.helper_availability_slots;
create policy helper_availability_slots_update_own
  on public.helper_availability_slots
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

drop policy if exists helper_availability_slots_delete_own on public.helper_availability_slots;
create policy helper_availability_slots_delete_own
  on public.helper_availability_slots
  for delete
  to authenticated
  using (
    helper_id = public.current_profile_id()
    and public.is_current_profile_helper()
  );
