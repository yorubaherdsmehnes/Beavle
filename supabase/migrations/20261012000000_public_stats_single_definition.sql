-- 20261012000000_public_stats_single_definition.sql
--
-- public_stats() feeds the marketing site's two headline numbers. It used to be redefined by both
-- 20261011000003_plan_reach.sql (real counts only) and 20261011000004_dev_stat_bumps.sql (real counts + bumps),
-- so whichever ran last won, and re-running the earlier file silently dropped the bumps.
--
-- From now on this is the ONLY place public_stats() is defined. It is safe to run any number of times, and being
-- the newest migration it wins on every fresh database too. It creates dev_stat_bumps itself if it is missing, so
-- it does not depend on 000004 having run first.
--
-- TO REMOVE THE BUMPS LATER: add a newer migration that re-creates public_stats() without the bump query, then
-- drop dev_bump_stat(text), dev_bump_totals() and the table dev_stat_bumps.

create table if not exists public.dev_stat_bumps (
  id         bigint generated always as identity primary key,
  stat       text not null check (stat in ('started_designing', 'projects_saved')),
  amount     integer not null default 1 check (amount between 1 and 1000),
  created_at timestamptz not null default now()
);

alter table public.dev_stat_bumps enable row level security;   -- no policies: service role only
revoke all on public.dev_stat_bumps from anon, authenticated;
grant select, insert on public.dev_stat_bumps to service_role;

create or replace function public.public_stats()
returns json
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  real_visitors bigint;
  real_projects bigint;
  bump_visitors bigint;
  bump_projects bigint;
begin
  select count(*) into real_visitors from public.plan_reach;
  select count(*) into real_projects from public.plan_layouts;

  select coalesce(sum(amount) filter (where stat = 'started_designing'), 0),
         coalesce(sum(amount) filter (where stat = 'projects_saved'), 0)
    into bump_visitors, bump_projects
    from public.dev_stat_bumps;

  return json_build_object(
    'visitors', real_visitors + bump_visitors,
    'projects', real_projects + bump_projects
  );
end;
$$;

revoke all on function public.public_stats() from public;
grant execute on function public.public_stats() to anon, authenticated, service_role;
