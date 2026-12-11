drop view if exists game_leaderboard;

create view game_leaderboard as
select
  gc.user_id,
  coalesce(p.full_name, 'Anonymous Developer') as display_name,
  (gc.career_state->'rankedSnapshot'->>'finalCapital')::numeric     as final_capital,
  (gc.career_state->'rankedSnapshot'->>'peakSeasonProfit')::numeric as peak_season_profit,
  (gc.career_state->'rankedSnapshot'->>'projectsDone')::int         as projects_done,
  (gc.career_state->'rankedSnapshot'->>'level')::text               as career_tier,
  gc.updated_at
from game_careers gc
left join profiles p on p.id = gc.user_id
where (gc.visibility->>'recruiterVisibilityOptIn')::boolean is true
  and gc.career_state ? 'rankedSnapshot'
order by final_capital desc nulls last;

comment on view game_leaderboard is
  'Season-3 snapshot leaderboard: final_capital, peak_season_profit,
   projects_done, career_tier, frozen once a player completes 3 seasons
   (career_state.rankedSnapshot), so later free play never changes it.';

grant select on game_leaderboard to authenticated;