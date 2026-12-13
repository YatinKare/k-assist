-- Owners need to read paused listings to reactivate them. Public reads still
-- use helper_services_select_active.
create policy helper_services_select_own
  on public.helper_services for select to authenticated
  using (helper_id = public.current_profile_id() and public.is_current_profile_helper());

-- Changes to approved listings go through change requests. Setup and admin
-- approval can still write listings with their existing privileged roles.
revoke insert, update, delete on public.helper_services from authenticated;
grant update (is_active) on public.helper_services to authenticated;

create or replace function public.save_assistant_availability(
  p_weekly jsonb,
  p_exclusions jsonb
)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_helper uuid := public.current_profile_id();
begin
  if v_helper is null or not public.is_current_profile_helper()
    or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'Only an active assistant can update availability' using errcode = '42501';
  end if;

  if jsonb_typeof(p_weekly) is distinct from 'array'
    or jsonb_typeof(p_exclusions) is distinct from 'array' then
    raise exception 'An availability schedule and date exclusion list are required' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtext(v_helper::text));

  -- Retain disabled windows so a deliberately closed schedule stays closed
  -- for assistants who still have legacy slots.
  update public.assistant_weekly_availability as w
  set is_active = false
  where w.helper_id = v_helper and w.is_active and not exists (
    select 1
    from jsonb_to_recordset(p_weekly) as next(day_of_week integer, start_minute integer, end_minute integer)
    where (next.day_of_week, next.start_minute, next.end_minute) = (w.day_of_week, w.start_minute, w.end_minute)
  );

  insert into public.assistant_weekly_availability (helper_id, day_of_week, start_minute, end_minute)
  select distinct v_helper, day_of_week, start_minute, end_minute
  from jsonb_to_recordset(p_weekly) as next(day_of_week integer, start_minute integer, end_minute integer)
  on conflict (helper_id, day_of_week, start_minute, end_minute)
  do update set is_active = true where not assistant_weekly_availability.is_active;

  delete from public.assistant_date_exclusions as e
  where e.helper_id = v_helper and not exists (
    select 1
    from jsonb_to_recordset(p_exclusions) as next(excluded_date date)
    where next.excluded_date = e.excluded_date
  );

  insert into public.assistant_date_exclusions (helper_id, excluded_date, reason)
  select v_helper, excluded_date, nullif(btrim(reason), '')
  from jsonb_to_recordset(p_exclusions) as next(excluded_date date, reason text)
  on conflict (helper_id, excluded_date)
  do update set reason = excluded.reason
  where assistant_date_exclusions.reason is distinct from excluded.reason;
end;
$$;

revoke all on function public.save_assistant_availability(jsonb, jsonb) from public, anon;
grant execute on function public.save_assistant_availability(jsonb, jsonb) to authenticated;
