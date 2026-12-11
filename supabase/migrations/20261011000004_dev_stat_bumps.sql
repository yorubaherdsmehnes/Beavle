-- 20261011000004_dev_stat_bumps.sql
--
-- Dev-only manual bumps for the marketing site's two headline numbers ("Started designing", "Projects saved").
-- Every press on the hidden /dev-counter page is logged as one row here and is added on top of the real counts
-- inside public_stats(), so the landing page shows real + bumps.
--
-- Written only by dev_bump_stat() with the service-role key (the /api/dev-counter route). Never touchable from
-- the browser.
--
-- TO REMOVE COMPLETELY LATER (after deleting the page with scripts/remove-dev-counter.mjs):
--   1. in a NEW migration, re-create public_stats() without the bump terms (copy it from 20261012000000_public_stats_single_definition.sql)
--   2. drop function public.dev_bump_stat(text), public.dev_bump_totals();
--   3. drop table public.dev_stat_bumps;

create table if not exists public.dev_stat_bumps (
  id         bigint generated always as identity primary key,
  stat       text not null check (stat in ('started_designing', 'projects_saved')),
  amount     integer not null default 1 check (amount between 1 and 1000),
  created_at timestamptz not null default now()
);

alter table public.dev_stat_bumps enable row level security;   -- no policies: service role only
revoke all on public.dev_stat_bumps from anon, authenticated;

create or replace function public.dev_bump_totals()
returns json
language sql
stable
security definer
set search_path = public
as $$
  select json_build_object(
    'started_designing', coalesce(sum(amount) filter (where stat = 'started_designing'), 0),
    'projects_saved',    coalesce(sum(amount) filter (where stat = 'projects_saved'), 0)
  )
  from public.dev_stat_bumps;
$$;

create or replace function public.dev_bump_stat(p_stat text)
returns json
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.dev_stat_bumps (stat) values (p_stat);   -- the check constraint rejects unknown stats
  return public.dev_bump_totals();
end;
$$;

revoke all on function public.dev_bump_totals() from public, anon, authenticated;
revoke all on function public.dev_bump_stat(text) from public, anon, authenticated;
grant execute on function public.dev_bump_totals() to service_role;
grant execute on function public.dev_bump_stat(text) to service_role;
grant select, insert on public.dev_stat_bumps to service_role;

-- public_stats() (which adds these bumps to the real counts) is defined once, in
-- 20261012000000_public_stats_single_definition.sql. Do not redefine it here.
