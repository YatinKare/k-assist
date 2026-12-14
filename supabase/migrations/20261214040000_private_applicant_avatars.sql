-- Privacy fix for #75:
-- 1. Create private bucket `assistant-avatars-private` (owner + service_role only) for applicant drafts and pending replacements.
-- 2. Harden public bucket `assistant-avatars` so only service_role can publish/delete approved active profile images and public/auth clients cannot enumerate objects.
-- 3. Update `complete_assistant_profile_setup` so private storage references (`private-avatar:...`) are never copied directly into public `profiles.avatar_url`.

-- ============================================================================
-- 1. Private storage bucket for unapproved applicant & pending replacement photos
-- ============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'assistant-avatars-private',
  'assistant-avatars-private',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
)
on conflict (id) do update
set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists assistant_avatars_private_select_own on storage.objects;
create policy assistant_avatars_private_select_own
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'assistant-avatars-private'
    and coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists assistant_avatars_private_insert_own on storage.objects;
create policy assistant_avatars_private_insert_own
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'assistant-avatars-private'
    and coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists assistant_avatars_private_update_own on storage.objects;
create policy assistant_avatars_private_update_own
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'assistant-avatars-private'
    and coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'assistant-avatars-private'
    and coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists assistant_avatars_private_delete_own on storage.objects;
create policy assistant_avatars_private_delete_own
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'assistant-avatars-private'
    and coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- ============================================================================
-- 2. Harden public `assistant-avatars` bucket: approved published images only
--    (service_role writes/deletes; direct public URL reads work via public=true
--     without granting storage.objects SELECT enumeration to anon/authenticated)
-- ============================================================================
drop policy if exists assistant_avatars_public_read on storage.objects;
drop policy if exists assistant_avatars_insert_own on storage.objects;
drop policy if exists assistant_avatars_update_own on storage.objects;
drop policy if exists assistant_avatars_delete_own on storage.objects;

-- ============================================================================
-- 3. Update complete_assistant_profile_setup to keep private-avatar: refs out of
--    public profiles.avatar_url (promoted by publish-assistant-avatar edge function)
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
  v_nationalities text[];
  v_country text;
  v_city text;
  v_area text;
  v_languages text[];
  v_candidate_avatar text;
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

  if jsonb_typeof(p_payload->'nationalities') = 'array' and jsonb_array_length(p_payload->'nationalities') > 0 then
    select array_agg(distinct btrim(elem))
    into v_nationalities
    from jsonb_array_elements_text(p_payload->'nationalities') as elem
    where btrim(elem) <> '';
  end if;

  if v_nationalities is null or array_length(v_nationalities, 1) is null then
    if array_length(v_app.nationalities, 1) > 0 then
      v_nationalities := v_app.nationalities;
    elsif nullif(btrim(p_payload->>'country'), '') is not null then
      v_nationalities := array[btrim(p_payload->>'country')];
    elsif nullif(btrim(v_app.nationality), '') is not null then
      v_nationalities := array[btrim(v_app.nationality)];
    elsif array_length(v_profile.nationalities, 1) > 0 then
      v_nationalities := v_profile.nationalities;
    elsif nullif(btrim(v_profile.country), '') is not null then
      v_nationalities := array[btrim(v_profile.country)];
    else
      v_nationalities := '{}'::text[];
    end if;
  end if;

  v_country := coalesce(
    nullif(array_to_string(v_nationalities, ', '), ''),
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

  v_candidate_avatar := coalesce(
    nullif(btrim(p_payload->>'avatar_url'), ''),
    nullif(btrim(v_app.avatar_url), ''),
    v_profile.avatar_url
  );
  -- Never expose private-avatar: or preset: refs in public profiles.avatar_url;
  -- approved private headshots are published to public storage by publish-assistant-avatar.
  if v_candidate_avatar ~* '^https?://' then
    v_avatar_url := v_candidate_avatar;
  elsif v_profile.avatar_url ~* '^https?://' then
    v_avatar_url := v_profile.avatar_url;
  else
    v_avatar_url := null;
  end if;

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

  perform set_config('kassist.trusted_profile_write', 'on', true);
  update public.profiles
  set
    display_name = v_display_name,
    slug = v_slug,
    tagline = v_tagline,
    bio = v_bio,
    country = v_country,
    nationalities = v_nationalities,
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
