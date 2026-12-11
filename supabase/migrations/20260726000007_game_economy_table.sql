-- The one piece of simulator state that is genuinely global, not
-- per-user: the shared market cycle / macro state index every player's
-- simulation advances against (see advanceMacroTurn() in the draft
-- file). Same "public-read, service-role write" posture as
-- marketer_program_config (Manifest 7), a single-row config/state
-- table, not a per-user table.
--
-- Note this is genuinely mutable *shared* state (every player's
-- AcquirePhase advances the same macro index), so writes here are a
-- shared-write hot path across all concurrent players, if usage ever
-- gets real concurrency on this table, revisit with an atomic RPC
-- (e.g. a Postgres function doing the read-modify-write server-side)
-- rather than the client-driven read/compute/write round-trip the
-- draft file currently does.

create table if not exists game_economy (
  id                   smallint primary key default 1,
  current_market_cycle jsonb not null default '{}'::jsonb,
  macro_state_index    integer not null default 0,
  macro_updated_at     timestamptz not null default now(),
  constraint game_economy_singleton check (id = 1)
);

insert into game_economy (id) values (1)
on conflict (id) do nothing;

alter table game_economy enable row level security;

create policy "Anyone authenticated can read the shared economy state"
  on game_economy for select
  using (true);

-- No insert/update/delete policy for anon/authenticated, writes go
-- through service-role only (the advanceMacroTurn API route), same
-- reasoning as entitlements: the client can read what the server
-- knows, never self-report state that affects every player's game.