-- Add 5 requested service categories (Healthcare & Medical, Immigration visa support,
-- Airport assistant, Education & Language, Family & Childcare) and map seeded demo
-- assistants so every service is immediately bookable.

insert into public.services (
  id,
  slug,
  name,
  category,
  icon_name,
  description,
  default_hourly_rate_krw,
  min_hourly_rate_krw,
  max_hourly_rate_krw,
  sort_order,
  is_active
)
values
  (
    '00000000-0000-4000-8000-000000000107',
    'healthcare',
    'Healthcare & Medical',
    'healthcare',
    'HeartPulse',
    'Hospital & clinic visits, pharmacy errands, and practical communication support.',
    24000,
    15000,
    50000,
    7,
    true
  ),
  (
    '00000000-0000-4000-8000-000000000108',
    'immigration',
    'Immigration visa support',
    'immigration',
    'FileCheck',
    'Accompaniment for immigration office visits, visa paperwork prep, and ARC errands.',
    25000,
    15000,
    50000,
    8,
    true
  ),
  (
    '00000000-0000-4000-8000-000000000109',
    'airport',
    'Airport assistant',
    'arrival',
    'Plane',
    'Airport pickup guidance, SIM & transit setup, luggage help, and arrival orientation.',
    25000,
    15000,
    50000,
    9,
    true
  ),
  (
    '00000000-0000-4000-8000-000000000110',
    'education',
    'Education & Language',
    'education',
    'BookOpen',
    'Language school visits, study paperwork, tutoring setup, and local orientation.',
    20000,
    15000,
    50000,
    10,
    true
  ),
  (
    '00000000-0000-4000-8000-000000000111',
    'family',
    'Family & Childcare',
    'family',
    'Users',
    'Family errands, school & daycare visits, and practical communication for parents.',
    22000,
    15000,
    50000,
    11,
    true
  )
on conflict (slug) do update
set
  name = excluded.name,
  category = excluded.category,
  icon_name = excluded.icon_name,
  description = excluded.description,
  default_hourly_rate_krw = excluded.default_hourly_rate_krw,
  sort_order = excluded.sort_order,
  is_active = true;

-- Attach existing seeded demo helpers (if present) so each new service has live availability
insert into public.helper_services (helper_id, service_id, price_krw, duration_minutes, meeting_modes, is_active)
select p.id, s.id, coalesce(p.hourly_rate_krw, s.default_hourly_rate_krw), 60, array['in_person', 'video', 'chat']::public.meeting_mode[], true
from public.profiles p
join public.services s on (
  (p.slug = 'sarah' and s.slug in ('healthcare', 'immigration', 'family'))
  or (p.slug = 'ananya' and s.slug in ('education', 'airport', 'healthcare'))
  or (p.slug = 'daniel' and s.slug in ('airport', 'immigration', 'education', 'family'))
)
where p.role = 'helper'
  and p.is_active = true
on conflict (helper_id, service_id) do nothing;
