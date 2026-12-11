-- Backfill career_best from the pre-existing game_careers.career_state
-- ->'rankedSnapshot' data. Without this, every player who completed
-- season 3 before 20260803000002 shipped has no row in career_best,
-- and game_leaderboard (which now reads only from career_best) is
-- empty for them, this is why the leaderboard shows "not enough
-- ranked users" in the live app despite existing completed careers.

insert into career_best (
  user_id, attempt_number, final_capital, peak_season_profit,
  projects_done, level, career_state, updated_at
)
select
  gc.user_id,
  1 as attempt_number,  -- historical attempt count wasn't tracked pre-career_logs
  (gc.career_state->'rankedSnapshot'->>'finalCapital')::numeric,
  (gc.career_state->'rankedSnapshot'->>'peakSeasonProfit')::numeric,
  (gc.career_state->'rankedSnapshot'->>'projectsDone')::int,
  (gc.career_state->'rankedSnapshot'->>'level')::text,
  gc.career_state,
  gc.updated_at
from game_careers gc
where gc.career_state ? 'rankedSnapshot'
  and gc.career_state->'rankedSnapshot' is not null
  and gc.career_state->'rankedSnapshot' <> 'null'::jsonb
on conflict (user_id) do nothing;  -- never clobber a real career_best row