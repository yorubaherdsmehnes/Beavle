-- Lightweight, high-frequency log: one row per in-project cycle tick
-- (cyclesElapsed++ in BuildPhase.tsx's advanceCycle). Deliberately separate
-- from career_snapshots (JSON+PDF, fires ~2x per season on share/reset) —
-- this fires up to ~12x per season per project, so it stays JSON-only, no
-- Storage upload, and a much lighter row shape.

create table if not exists career_cycle_log (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users (id) on delete cascade,
  season_number  int not null,
  build_type     text,
  cycles_elapsed int not null,
  cycles_required int not null,
  capital_current bigint,
  career_state   jsonb not null,   -- full career snapshot at this tick, same as career_snapshots.career_state
  created_at     timestamptz not null default now()
);

create index if not exists career_cycle_log_user_id_created_at_idx
  on career_cycle_log (user_id, created_at desc);

alter table career_cycle_log enable row level security;

create policy "Users can read own cycle log"
  on career_cycle_log for select
  using (auth.uid() = user_id);

create policy "Users can insert own cycle log"
  on career_cycle_log for insert
  with check (auth.uid() = user_id);

grant select, insert on career_cycle_log to authenticated;
-- As with career_snapshots/game_careers, the actual writes from
-- /api/game/log-cycle run via the service-role client (bypasses RLS) —
-- these policies exist for any future direct-client read/write path.
