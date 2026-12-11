-- Leaderboard read speed.
--
-- game_leaderboard (20260901000010) is a plain view: every request re-parses
-- career_state JSON for EVERY career, runs four percent_rank() window sorts
-- over all rows, then sorts again and pages. Cost grows with total players
-- and is paid on every 15s refresh from every open client.
--
-- Fix: materialize the scored result once, index the sort key, and make
-- game_leaderboard a thin view over it. Clients read ~10 pre-sorted rows by
-- index. The app code is unchanged (same view name and columns).
--
-- Freshness: refreshed every minute by pg_cron when that extension is
-- available (Supabase: enable "pg_cron" under Database > Extensions), and
-- callable manually via select refresh_game_leaderboard();

-- 1. Rename the existing scored view and materialize it.
alter view if exists game_leaderboard rename to game_leaderboard_live;

create materialized view if not exists game_leaderboard_mv as
  select * from game_leaderboard_live;

-- Unique index is required for REFRESH ... CONCURRENTLY (no read blocking).
create unique index if not exists game_leaderboard_mv_user_uidx
  on game_leaderboard_mv (user_id);
create index if not exists game_leaderboard_mv_score_idx
  on game_leaderboard_mv (composite_score desc nulls last);

-- 2. Public read surface keeps its old name.
create or replace view game_leaderboard as
  select * from game_leaderboard_mv
  order by composite_score desc nulls last;

grant select on game_leaderboard to authenticated;

-- 3. Refresh helper.
create or replace function refresh_game_leaderboard()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  refresh materialized view concurrently game_leaderboard_mv;
end;
$$;

revoke all on function refresh_game_leaderboard() from public;
grant execute on function refresh_game_leaderboard() to service_role;

-- 4. Schedule (skipped silently if pg_cron isn't enabled).
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule(
      'refresh-game-leaderboard',
      '* * * * *',
      'select refresh_game_leaderboard();'
    );
  else
    raise notice 'pg_cron not installed: call refresh_game_leaderboard() on a schedule instead.';
  end if;
end $$;
