-- Replaces the student/NYSC-scoped, verification_method-joined view with
-- an open, composite-score leaderboard.
--
-- What changes vs the previous view (20260803000002_career_best_leaderboard.sql):
--   1. Drops the `student_verifications` join and `verification_method`
--      column entirely — no more NYSC-state/national scoping.
--   2. Drops the `recruiterVisibilityOptIn` gate. The leaderboard's only
--      access restriction now is "signed in" — enforced the same way it
--      always was for read access (`grant select ... to authenticated`
--      below), not by a per-row opt-in flag. Anyone who has completed a
--      season and has a career_best row appears.
--   3. Fixes the capital-gaming hole: final_capital is now NET of
--      dbLoanOutstanding, not gross. Under the old gross figure a player
--      could take on debt purely to inflate their leaderboard number,
--      since Outstanding Debt was never itself a scored category.
--   4. Adds an activity floor to longevity: seasons only count toward
--      career_longevity if at least one project was completed in that
--      season (projectsAtEnd increased vs. the prior season entry).
--      Without this, opening a season and letting it lapse idly still
--      incremented the raw seasonHistory count.
--   5. Converts "fewest failures" from a raw count into a RATE
--      (projectsFailed / projectsAttempted), gated behind a minimum
--      number of attempts. As a raw count this rewarded doing nothing —
--      a player who took on one guaranteed-success project beat a
--      player who attempted five ambitious ones and failed once. Players
--      below the attempts floor are NOT excluded from the leaderboard —
--      they just score worst-case (0) on this one component, so minimal
--      play can't win on reliability by default.
--   6. Adds a weighted composite_score, the actual sort key, built from
--      four independent axes: capital (scale), xp (progression),
--      longevity (durability, activity-gated), reliability (failure
--      rate, attempts-gated). Weights sum to 1.0 and can be retuned here
--      without touching application code.
--
-- Composite methodology: raw values across these four categories are in
-- incompatible units (₦ millions vs. xp points vs. season counts vs. a
-- 0-1 rate), so summing them directly would let whichever category has
-- the largest numeric range dominate. Instead each category is converted
-- to a percentile rank (0-1, via percent_rank()) among all leaderboard
-- rows, then the four percentiles are combined with fixed weights. This
-- is the standard fix for combining differently-scaled metrics into one
-- score, and keeps the composite explainable ("you're in the top 20% on
-- capital, top 40% on longevity, ...") rather than an opaque blend.

drop view if exists game_leaderboard;

create or replace function _questt_season_activity_floor_met(season_history jsonb)
returns int
language sql
immutable
as $$
  -- Counts seasons in seasonHistory where projectsAtEnd increased
  -- relative to the previous entry (or is > 0 for the first entry),
  -- i.e. the player actually completed at least one project that
  -- season rather than just letting it lapse idle.
  select count(*)::int
  from (
    select
      (elem->>'projectsAtEnd')::int as projects_at_end,
      lag((elem->>'projectsAtEnd')::int) over (order by ord) as prev_projects_at_end
    from jsonb_array_elements(coalesce(season_history, '[]'::jsonb)) with ordinality as t(elem, ord)
  ) s
  where projects_at_end > coalesce(prev_projects_at_end, 0);
$$;

-- Minimum projects attempted (done + failed) in a career before the
-- reliability (fewest-failures) category scores anything other than
-- worst-case. Tune here.
create or replace function _questt_min_attempts_for_reliability()
returns int
language sql
immutable
as $$ select 3; $$;

create view game_leaderboard as
with base as (
  select
    cb.user_id,
    coalesce(p.full_name, 'Anonymous Developer')         as display_name,

    -- Fix 3: net capital, not gross.
    coalesce((cb.career_state->>'capitalCurrent')::numeric, cb.final_capital, 0)
      - coalesce((cb.career_state->>'dbLoanOutstanding')::numeric, 0)
                                                            as final_capital_net,

    coalesce((cb.career_state->>'xp')::numeric, 0)         as xp,
    cb.level                                                as career_tier,

    -- Fix 4: activity-gated longevity, not raw season count.
    _questt_season_activity_floor_met(cb.career_state->'seasonHistory')
                                                            as career_longevity,

    coalesce(cb.projects_done, (cb.career_state->>'projectsCompleted')::int, 0)
                                                            as projects_done,
    coalesce((cb.career_state->>'projectsFailed')::int, 0)  as projects_failed,

    cb.peak_season_profit,
    cb.updated_at
  from career_best cb
  left join profiles p on p.id = cb.user_id
),
scored as (
  select
    b.*,
    (b.projects_done + b.projects_failed)                  as projects_attempted,
    -- Fix 5: rate, not count; null (worst-case) below the attempts floor.
    case
      when (b.projects_done + b.projects_failed) >= _questt_min_attempts_for_reliability()
        then round(b.projects_failed::numeric / nullif(b.projects_done + b.projects_failed, 0), 4)
      else null
    end                                                     as failure_rate
  from base b
),
ranked as (
  select
    s.*,
    percent_rank() over (order by s.final_capital_net asc)::numeric  as pctile_capital,
    percent_rank() over (order by s.xp asc)::numeric                 as pctile_xp,
    percent_rank() over (order by s.career_longevity asc)::numeric   as pctile_longevity,
    -- Reliability percentile is over (1 - failure_rate) so "fewer
    -- failures" ranks higher; rows below the attempts floor get 0
    -- (worst-case), not excluded from the window, so they don't skew
    -- everyone else's percentile and don't win on an unearned floor score.
    percent_rank() over (
      order by coalesce(1 - s.failure_rate, 0) asc
    )::numeric                                                       as pctile_reliability
  from scored s
)
select
  r.user_id,
  r.display_name,
  round(r.final_capital_net, 2)                             as final_capital,
  round(r.xp, 0)                                             as xp,
  r.career_tier,
  r.career_longevity,
  r.projects_done,
  r.projects_failed,
  r.projects_attempted,
  r.failure_rate,
  r.peak_season_profit,
  round(
    0.30 * r.pctile_capital +
    0.25 * r.pctile_xp +
    0.20 * r.pctile_longevity +
    0.25 * r.pctile_reliability,
    4
  )                                                          as composite_score,
  r.updated_at
from ranked r
order by composite_score desc nulls last;

comment on view game_leaderboard is
  'Open to all signed-in users with a completed career_best row — no
   student/NYSC gating, no recruiterVisibilityOptIn requirement (dropped
   in this migration). Ranked by composite_score: a weighted blend of
   percentile rank across final_capital (net of debt, 30%), xp (25%),
   activity-gated career_longevity (20%), and attempts-gated failure
   rate as reliability (25%). See migration comment for full rationale.';

-- Read access restricted to signed-in users only, same mechanism as
-- before, this is what "signed up/in users only" is actually enforced
-- by now that the row-level opt-in flag is gone.
grant select on game_leaderboard to authenticated;