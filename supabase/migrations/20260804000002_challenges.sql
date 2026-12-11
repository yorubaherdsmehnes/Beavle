-- 20260804230000_challenges.sql
--
-- "Challenge a Developer" async multiplayer mode, QuESTT spec v1 §2.
-- Two independent tables: `challenges` (the shared seed + scenario config a
-- link points to) and `challenge_attempts` (one row per player who plays
-- it). Deliberately no server-authoritative shared game state here, see
-- spec §7, this is "same exam, different rooms," not a live race.

create extension if not exists "pgcrypto";

create type challenge_status as enum ('open', 'completed', 'expired');

create table if not exists challenges (
  id uuid primary key default gen_random_uuid(),
  creator_user_id uuid not null references auth.users(id) on delete cascade,
  seed text not null,
  scenario_config jsonb not null default '{}'::jsonb,
  status challenge_status not null default 'open',
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '7 days')
);

create index if not exists challenges_creator_user_id_idx on challenges (creator_user_id);
create index if not exists challenges_status_idx on challenges (status);

create table if not exists challenge_attempts (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid not null references challenges(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  guest_name text,
  final_score numeric not null,
  game_state_snapshot jsonb not null default '{}'::jsonb,
  completed_at timestamptz not null default now(),

  -- Exactly one of user_id / guest_name must be set, an attempt is either
  -- a signed-in player or a named guest, never neither, never both.
  constraint challenge_attempts_identity_check check (
    (user_id is not null and guest_name is null)
    or (user_id is null and guest_name is not null)
  )
);

create index if not exists challenge_attempts_challenge_id_idx on challenge_attempts (challenge_id);

-- One attempt per (challenge, user), prevents replay-until-you-win for
-- signed-in players (spec §2). Partial index since user_id is nullable.
create unique index if not exists challenge_attempts_one_per_user
  on challenge_attempts (challenge_id, user_id)
  where user_id is not null;

-- One attempt per (challenge, guest_name), same replay protection for
-- guest play. Guests are trusted to supply a stable name; this is a
-- friction/abuse deterrent, not an identity guarantee.
create unique index if not exists challenge_attempts_one_per_guest
  on challenge_attempts (challenge_id, guest_name)
  where guest_name is not null;

alter table challenges enable row level security;
alter table challenge_attempts enable row level security;

-- Challenges: anyone with the link can read (the whole point is a public
-- share link), but only the creator (or service role) can write.
create policy "challenges are publicly readable"
  on challenges for select
  using (true);

create policy "creator can insert their own challenge"
  on challenges for insert
  with check (auth.uid() = creator_user_id);

-- Attempts: readable by anyone (needed for the head-to-head comparison
-- screen, Player B needs to see Player A's finished attempt, and vice
-- versa once both are done). Full breakdown teasing/blurring (spec §2 step
-- 4) is a presentation-layer concern in the API route, not RLS.
create policy "attempts are publicly readable"
  on challenge_attempts for select
  using (true);

-- Inserts happen via the service-role client in submit-attempt/route.ts
-- (guest play has no auth.uid() to check against), so no permissive
-- authenticated insert policy is defined here on purpose.