-- Supersedes career_cycle_log (20260803000000): that table was flat rows
-- tagged with season_number. This is the nested shape actually asked for:
-- cycles inside a season object, seasons inside an attempt (one "career"
-- playthrough), attempts inside one row per user. One JSONB document per
-- user rather than N rows, since the whole point is nesting, not querying
-- individual cycles relationally.
--
-- Shape of `data`:
-- {
--   "attempts": [
--     {
--       "attempt_number": 1,
--       "started_at": "...",
--       "closed": false,
--       "ended_at": null,
--       "final_snapshot": null,        -- filled in on Start New Career (see career_best)
--       "seasons": [
--         {
--           "season_number": 1,
--           "cycles": [
--             { "cycle_id": "s1-c1", "cycles_elapsed": 1, "cycles_required": 12,
--               "capital_current": 1234567, "build_type": "residential_low",
--               "logged_at": "..." },
--             ...
--           ]
--         }
--       ]
--     }
--   ]
-- }
--
-- career_cycle_log (the old flat table) is left in place rather than
-- dropped, no data-loss risk if anything else still reads it, but
-- /api/game/log-cycle now writes here instead.

create table if not exists career_logs (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  data        jsonb not null default '{"attempts": []}'::jsonb,
  updated_at  timestamptz not null default now()
);

alter table career_logs enable row level security;

create policy "Users can read own career logs"
  on career_logs for select
  using (auth.uid() = user_id);

grant select on career_logs to authenticated;
-- No insert/update grant to authenticated: every write is a
-- read-modify-write against a single JSONB doc (find-or-create the open
-- attempt/season, push a cycle), which is far simpler to do correctly in
-- the API route than as a single atomic SQL statement, so writes go
-- through the service-role client only, same as career_snapshots/
-- game_careers.
