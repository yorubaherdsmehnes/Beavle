-- Item 17: Leaderboard weighting decision + implementation.
--
-- DECISION (product call made here, per the manifest's "needs a design
-- decision first" status): rank by PROFIT MARGIN %, not raw profit, and
-- surface a risk tag alongside it rather than folding risk into the sort
-- key itself. This matches what QuesttEngine.tsx's LeaderboardPanel
-- already renders (r.marginPct as the primary sort value, r.riskTag as an
-- additive badge), this migration brings the real view in line with that
-- UI instead of leaving it fed by demo data.
--
-- Why margin % over a fully risk-adjusted score: margin % (profit ÷ total
-- capital deployed) already normalizes for scale, which removes most of
-- pure-profit's bias toward whoever simply deployed the most capital.
-- Folding leverage into the sort key too would make the ranking harder to
-- explain ("why did this drop 4 spots") for a formula this early in the
-- game's life; a visible tag keeps the sort legible while still showing
-- risk. Revisit as a fully risk-adjusted score if margin % alone still
-- rewards degenerate high-leverage play in practice.
--
-- Historical entries: not backfilled/recomputed as a separate step,
-- because this view is computed live off game_careers.career_state on
-- every read (see 20260726000008_game_leaderboard.sql), there is no
-- stored historical rank to reconcile. Every row, old and new, is always
-- ranked under the current formula.

-- CREATE OR REPLACE VIEW can only append new columns at the end; it can't
-- insert margin_pct/risk_tag ahead of updated_at without Postgres treating
-- that as a rename of the updated_at column (error 42P16). Drop and
-- recreate instead. Safe here: it's a read-only view with a single
-- `grant select` re-applied below, no dependent objects to worry about.
drop view if exists game_leaderboard;

create view game_leaderboard as
select
  gc.user_id,
  coalesce(p.full_name, 'Anonymous Developer') as display_name,
  (gc.career_state->>'bestProfit')::numeric        as best_profit,
  (gc.career_state->>'careerLevel')::text          as career_level,

  -- Item 17: margin % is the primary ranking metric, profit relative to
  -- capital deployed, not raw profit. NULLIF guards the zero-deployed
  -- case (a brand-new career) so this divides to null instead of erroring.
  case
    when nullif((gc.career_state->>'totalProjectCostSim')::numeric, 0) is null then null
    else round(
      100 * (gc.career_state->>'bestProfit')::numeric
          / (gc.career_state->>'totalProjectCostSim')::numeric,
      1
    )
  end as margin_pct,

  -- Item 17: risk tag, additive display only, does not affect sort order.
  -- Proxied from outstanding Development Bank leverage relative to peak
  -- capital, since that's the clearest debt signal currently in
  -- career_state. 'low' also covers the zero-capital-peak edge case.
  case
    when coalesce((gc.career_state->>'capitalPeak')::numeric, 0) <= 0 then 'low'
    when (coalesce((gc.career_state->>'dbLoanOutstanding')::numeric, 0)
          / (gc.career_state->>'capitalPeak')::numeric) > 0.3 then 'high'
    when (coalesce((gc.career_state->>'dbLoanOutstanding')::numeric, 0)
          / (gc.career_state->>'capitalPeak')::numeric) > 0 then 'med'
    else 'low'
  end as risk_tag,

  gc.updated_at
from game_careers gc
left join profiles p on p.id = gc.user_id
where (gc.visibility->>'recruiterVisibilityOptIn')::boolean is true
order by
  -- Careers with no deployed capital yet (margin_pct null) sort last,
  -- never above a real, nonsensical zero/negative-profit low-risk career.
  margin_pct desc nulls last,
  best_profit desc nulls last;

comment on view game_leaderboard is
  'Item 17: ranked by profit margin % (bestProfit / totalProjectCostSim),
   not raw profit, with a risk_tag column (low/med/high, from Development
   Bank leverage vs peak capital) shown alongside as an additive badge —
   risk does not affect sort order. Opt-in-only via
   game_careers.visibility.recruiterVisibilityOptIn, same as before.
   Computed live on every read, so there is no historical-entries
   backfill step: old and new rows are always ranked under this formula.';

grant select on game_leaderboard to authenticated;