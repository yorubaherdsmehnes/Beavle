-- Per-user persistence for the Developer Simulator, replacing the
-- draft's window.storage calls (an artifact-only API that doesn't
-- exist in this app) with real rows. One row per user, the reducer's
-- `career` state, active project, run history, and visibility settings
-- all live together here rather than as four separate keys, since
-- they're always read/written together (see gameStorage.ts).
--
-- Deliberately one JSONB blob per concern rather than a fully
-- normalized schema, this state is written on every game action
-- (debounced client-side, see gameStorage.ts) and read as a whole on
-- load; normalizing it would mean N round-trips for what is really one
-- document. Same trade-off already made in feedback/analytics_events-
-- style tables elsewhere in this app for high-write, whole-document data.

create table if not exists game_careers (
  user_id            uuid primary key references auth.users (id) on delete cascade,
  career_state       jsonb not null default '{}'::jsonb,   -- the reducer's `career` object
  active_project     jsonb,                                 -- null between projects
  history            jsonb not null default '[]'::jsonb,    -- completed-project history array
  visibility         jsonb not null default '{"simStatsVisible": false, "recruiterVisibilityOptIn": false}'::jsonb,
  last_active_at     timestamptz not null default now(),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create or replace function game_careers_set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists game_careers_updated_at on game_careers;
create trigger game_careers_updated_at
  before update on game_careers
  for each row execute function game_careers_set_updated_at();

alter table game_careers enable row level security;

-- Owner-only read/write, this is personal game-progress data, not
-- something other users or anon should ever see directly (the
-- leaderboard is a separate, deliberately narrow view, see
-- 20260726000007_game_leaderboard.sql, for the one slice that's
-- meant to be shared).
create policy "Users can read own career"
  on game_careers for select
  using (auth.uid() = user_id);

create policy "Users can upsert own career"
  on game_careers for insert
  with check (auth.uid() = user_id);

create policy "Users can update own career"
  on game_careers for update
  using (auth.uid() = user_id);