-- 20261011000000_plan_layouts_unique_name.sql
--
-- A person cannot have two projects with the same name (ignoring case and surrounding/double spaces).
-- The app checks this before saving; this index is the backstop for two saves racing each other.
--
-- Rows that already share a name keep the oldest one as it is and get " (2)", " (3)" ... on the newer ones,
-- so the index can be created without losing anything.

with ranked as (
  select id, row_number() over (partition by user_id, lower(btrim(regexp_replace(name, '\s+', ' ', 'g'))) order by created_at, id) as rn
  from public.plan_layouts
)
update public.plan_layouts p
set name = p.name || ' (' || r.rn || ')'
from ranked r
where p.id = r.id and r.rn > 1;

create unique index if not exists plan_layouts_user_name_uidx
  on public.plan_layouts (user_id, lower(btrim(regexp_replace(name, '\s+', ' ', 'g'))));
