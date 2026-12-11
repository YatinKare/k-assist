-- Helper direct messaging schema (issue #22)
-- Immutable direct messages between a seeker and an active helper

-- 1. Table
create table public.direct_messages (
  id uuid primary key default gen_random_uuid(),
  seeker_id uuid not null references public.profiles(id) on delete cascade,
  helper_id uuid not null references public.profiles(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default timezone('utc', now()),
  check (seeker_id <> helper_id),
  check (sender_id = seeker_id or sender_id = helper_id)
);

-- 2. Indexes
create index idx_direct_messages_thread_created
  on public.direct_messages (seeker_id, helper_id, created_at asc);

create index idx_direct_messages_helper_created
  on public.direct_messages (helper_id, created_at desc);

create index idx_direct_messages_seeker_created
  on public.direct_messages (seeker_id, created_at desc);

-- 3. Trigger
create or replace function public.prepare_direct_message_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.body := btrim(coalesce(new.body, ''));

  if char_length(new.body) < 1 or char_length(new.body) > 2000 then
    raise exception 'Message body must be between 1 and 2000 characters'
      using errcode = '22023';
  end if;

  if not exists (
    select 1
    from public.profiles
    where id = new.helper_id
      and role = 'helper'
      and is_active = true
  ) then
    raise exception 'Selected helper is not active or does not exist'
      using errcode = '22023';
  end if;

  if auth.uid() is not null and new.sender_id is distinct from public.current_profile_id() then
    raise exception 'sender_id must match the authenticated user profile'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

create trigger direct_messages_prepare_insert
  before insert on public.direct_messages
  for each row execute function public.prepare_direct_message_insert();

-- 4. Row Level Security
alter table public.direct_messages enable row level security;

create policy direct_messages_select_participant
  on public.direct_messages
  for select
  to authenticated
  using (
    coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
    and (
      seeker_id = public.current_profile_id()
      or helper_id = public.current_profile_id()
    )
  );

create policy direct_messages_insert_participant
  on public.direct_messages
  for insert
  to authenticated
  with check (
    coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
    and sender_id = public.current_profile_id()
    and (
      seeker_id = public.current_profile_id()
      or helper_id = public.current_profile_id()
    )
    and exists (
      select 1
      from public.profiles p
      where p.id = helper_id
        and p.role = 'helper'
        and p.is_active = true
    )
  );

-- 5. Grants
revoke all on public.direct_messages from anon;
grant select, insert on public.direct_messages to authenticated;
