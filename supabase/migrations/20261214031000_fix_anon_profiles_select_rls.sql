-- Fix anonymous guest browsing on public.profiles:
-- profiles_select previously referenced public.direct_messages inline, which
-- threw "permission denied for table direct_messages" for anon users.
-- Move the helper-to-client visibility check into a SECURITY DEFINER helper
-- that short-circuits to false when auth.uid() is null.

create or replace function public.is_client_of_current_helper(p_profile_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select case
    when auth.uid() is null then false
    else exists (
      select 1
      from public.bookings b
      where b.seeker_id = p_profile_id
        and b.helper_id = public.current_profile_id()
    ) or exists (
      select 1
      from public.direct_messages dm
      where dm.seeker_id = p_profile_id
        and dm.helper_id = public.current_profile_id()
    )
  end;
$$;

revoke all on function public.is_client_of_current_helper(uuid) from public;
grant execute on function public.is_client_of_current_helper(uuid) to anon, authenticated;

drop policy if exists profiles_select on public.profiles;
create policy profiles_select
  on public.profiles
  for select
  to anon, authenticated
  using (
    (role = 'helper' and is_active = true and assistant_status = 'active')
    or (auth_user_id = auth.uid())
    or public.is_client_of_current_helper(profiles.id)
  );
