-- game_leaderboard currently has no notion of student vs NYSC, every
-- opted-in row shows up regardless, and the "NYSC State" / "National"
-- tabs in QuesttEngine.tsx are cosmetic (scope lives in the React
-- Query key but is never applied to the actual query). This adds the
-- one column needed to fix that: each row's verification method, from
-- student_verifications, so the client can filter national -> everyone
-- except nysc_code, nysc_state -> nysc_code only.
--
-- left join, not inner: a game_careers row can in principle predate any
-- verification (or a verification could get deleted later), we don't
-- want an opted-in player to silently vanish from every scope just
-- because the join has nothing to match. Those show verification_method
-- = null and the client treats null as "national" (see the code change
-- alongside this migration), visible somewhere by default rather than
-- invisible everywhere.

drop view if exists game_leaderboard;

create view game_leaderboard as
select
  gc.user_id,
  coalesce(p.full_name, 'Anonymous Developer') as display_name,
  (gc.career_state->'rankedSnapshot'->>'finalCapital')::numeric     as final_capital,
  (gc.career_state->'rankedSnapshot'->>'peakSeasonProfit')::numeric as peak_season_profit,
  (gc.career_state->'rankedSnapshot'->>'projectsDone')::int         as projects_done,
  (gc.career_state->'rankedSnapshot'->>'level')::text               as career_tier,
  sv.method                                                          as verification_method,
  gc.updated_at
from game_careers gc
left join profiles p on p.id = gc.user_id
left join student_verifications sv
  on sv.user_id = gc.user_id
  and sv.status = 'verified'
where (gc.visibility->>'recruiterVisibilityOptIn')::boolean is true
  and gc.career_state ? 'rankedSnapshot'
  and gc.career_state->'rankedSnapshot' is not null
  and gc.career_state->'rankedSnapshot' <> 'null'::jsonb
order by final_capital desc nulls last;

comment on view game_leaderboard is
  'Season-3 snapshot leaderboard: final_capital, peak_season_profit,
   projects_done, career_tier, verification_method, frozen once a
   player completes 3 seasons (career_state.rankedSnapshot). Also fixes
   the earlier bug where career_state ? ''rankedSnapshot'' matched rows
   whose value was JSON null (key exists before season 3 completes) —
   now requires the value itself to be non-null.';

grant select on game_leaderboard to authenticated;