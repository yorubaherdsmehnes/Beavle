-- Replaces the write-once rankedSnapshot freeze (careerReducer.ts's
-- ACK_REPORT: "state.rankedSnapshot ?? (...)", written exactly once,
-- never overwritten, per that code's own comment) with a real "best of
-- all attempts, replaced when beaten" table. This is what makes the new
-- "Start New Career" flow's leaderboard-replacement behavior possible.
--
-- Comparison metric: final_capital, matching what the CURRENT live
-- game_leaderboard view already sorts by (20260801000001's `order by
-- final_capital desc`), the earlier margin_pct-based view
-- (20260727000003) was superseded by the season-snapshot view
-- (20260730000000) and is no longer what players are actually ranked by.

create table if not exists career_best (
  user_id             uuid primary key references auth.users (id) on delete cascade,
  attempt_number      int not null,
  final_capital       numeric,
  peak_season_profit  numeric,
  projects_done       int,
  level               text,
  career_state        jsonb,   -- full career_state at the moment this became the best attempt
  updated_at          timestamptz not null default now()
);

alter table career_best enable row level security;

create policy "Users can read own best career"
  on career_best for select
  using (auth.uid() = user_id);

grant select on career_best to authenticated;
-- Writes (insert-or-replace-if-better) happen via the service-role client
-- in /api/game/complete-career only, the comparison-then-replace logic
-- needs to read-then-decide, same reasoning as career_logs above.

-- Leaderboard now sources from career_best instead of
-- game_careers.career_state->'rankedSnapshot'. Still gated by
-- game_careers.visibility.recruiterVisibilityOptIn (joined in), and still
-- left-joins student_verifications for the NYSC-state/national scoping
-- added in 20260801000001, this migration only swaps *where* the ranked
-- numbers come from, not the opt-in or scoping behavior.
drop view if exists game_leaderboard;

create view game_leaderboard as
select
  cb.user_id,
  coalesce(p.full_name, 'Anonymous Developer') as display_name,
  cb.final_capital,
  cb.peak_season_profit,
  cb.projects_done,
  cb.level          as career_tier,
  sv.method         as verification_method,
  cb.updated_at
from career_best cb
left join profiles p on p.id = cb.user_id
left join game_careers gc on gc.user_id = cb.user_id
left join student_verifications sv
  on sv.user_id = cb.user_id
  and sv.status = 'verified'
where (gc.visibility->>'recruiterVisibilityOptIn')::boolean is true
order by cb.final_capital desc nulls last;

comment on view game_leaderboard is
  'Ranked by career_best.final_capital, the best of all a player''s
   completed (season >= 3) career attempts, replaced whenever a new
   attempt beats it (see /api/game/complete-career). Superseded the
   earlier write-once game_careers.career_state.rankedSnapshot freeze.
   Still opt-in-only via game_careers.visibility.recruiterVisibilityOptIn.';

grant select on game_leaderboard to authenticated;
