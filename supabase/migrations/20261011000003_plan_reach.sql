-- 20261011000003_plan_reach.sql
--
-- "People who reached the floor plan step", for the marketing site's headline number.
--
-- Anonymous visitors are not in auth.users, so they have to be recorded somewhere to be counted. One row per
-- person (browser): visitor_id is a random id the app keeps in the browser, nothing personal. If that person is,
-- or later becomes, a signed-in user, user_id is attached to the same row, so signing up after drawing never counts
-- them twice, and neither does signing in on a second device.
--
-- Written only through record_plan_reach() by the service-role key (the /api/plan-reach route); never readable or
-- writable by the browser directly.

create table if not exists public.plan_reach (
  visitor_id uuid primary key,
  user_id    uuid unique references auth.users(id) on delete set null,
  view       text not null check (view in ('mobile', 'desktop')),
  reached_at timestamptz not null default now()
);

alter table public.plan_reach enable row level security;   -- no policies: only the service role (bypasses RLS) can touch it
revoke all on public.plan_reach from anon, authenticated;

create or replace function public.record_plan_reach(p_visitor uuid, p_user uuid, p_view text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Already counted under this account (earlier visit, another device, or the backfill below).
  if p_user is not null and exists (select 1 from public.plan_reach where user_id = p_user) then
    return;
  end if;

  insert into public.plan_reach (visitor_id, user_id, view)
  values (p_visitor, p_user, p_view)
  on conflict (visitor_id) do update
    set user_id = coalesce(public.plan_reach.user_id, excluded.user_id);
exception when unique_violation then
  null;  -- two requests for the same account raced; one of them already counted it
end;
$$;

revoke all on function public.record_plan_reach(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.record_plan_reach(uuid, uuid, text) to service_role;

-- Everyone who has already saved a project certainly reached the plan step: count them from day one.
insert into public.plan_reach (visitor_id, user_id, view, reached_at)
select gen_random_uuid(), l.user_id, coalesce(min(l.view), 'desktop'), min(l.created_at)
from public.plan_layouts l
group by l.user_id
on conflict do nothing;

-- public_stats() is NOT defined here any more. It is defined exactly once, in
-- 20261012000000_public_stats_single_definition.sql, so re-running this file can never overwrite it.
