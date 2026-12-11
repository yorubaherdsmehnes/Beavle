-- Leaderboard is a narrow, derived view over game_careers, not a
-- separate written table, avoids a second write path that could drift
-- from career_state. Row-level security can't be applied to a view
-- directly in the way it applies to a table, so this view is defined
-- with security_invoker off (runs as the view owner) and does its own
-- opt-in filtering in the WHERE clause instead of relying on the
-- underlying table's RLS, which would otherwise hide every row from
-- every non-owning reader.
--
-- Only exposes what a leaderboard needs, never career_state,
-- active_project, or anything else that could leak a player's
-- in-progress details to another user.

create or replace view game_leaderboard as
select
  gc.user_id,
  coalesce(p.full_name, 'Anonymous Developer') as display_name,
  (gc.career_state->>'bestProfit')::numeric        as best_profit,
  (gc.career_state->>'careerLevel')::text          as career_level,
  gc.updated_at
from game_careers gc
left join profiles p on p.id = gc.user_id
where (gc.visibility->>'recruiterVisibilityOptIn')::boolean is true
order by (gc.career_state->>'bestProfit')::numeric desc nulls last;

comment on view game_leaderboard is
  'Opt-in-only leaderboard (recruiterVisibilityOptIn on game_careers.visibility).
   A user with opt-in off never appears here, regardless of score.
   Assumes a `profiles` table with a `display_name` column already
   exists in this schema, adjust the join if the real column name
   differs.';

-- Grant select on the view to authenticated users; the WHERE clause
-- above is what actually enforces the opt-in boundary, not table RLS.
grant select on game_leaderboard to authenticated;