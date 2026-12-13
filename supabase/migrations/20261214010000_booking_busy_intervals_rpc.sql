-- Privacy-preserving RPC for clients browsing assistant availability (#67).
-- Returns ONLY active booked intervals (scheduled_start, scheduled_end) for an
-- active assistant, exposing zero client PII, booking IDs, or notes.

create or replace function public.get_assistant_busy_intervals(
  p_helper_id uuid,
  p_from timestamptz default now(),
  p_to timestamptz default (now() + interval '30 days')
)
returns table (
  scheduled_start timestamptz,
  scheduled_end timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select
    b.scheduled_start,
    b.scheduled_end
  from public.bookings b
  join public.profiles p on p.id = b.helper_id
  where b.helper_id = p_helper_id
    and p.role = 'helper'
    and p.is_active = true
    and p.assistant_status = 'active'
    and b.status not in ('cancelled', 'declined')
    and b.scheduled_end > coalesce(p_from, now())
    and b.scheduled_start < coalesce(p_to, now() + interval '30 days')
  order by b.scheduled_start asc;
$$;

revoke all on function public.get_assistant_busy_intervals(uuid, timestamptz, timestamptz) from public;
grant execute on function public.get_assistant_busy_intervals(uuid, timestamptz, timestamptz) to anon, authenticated;
