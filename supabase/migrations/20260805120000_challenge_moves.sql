-- 20260805120000_challenge_moves.sql
--
-- QuESTT spec v1 §10, result integrity. submit-attempt/route.ts
-- already recomputes final_score server-side via scoreChallengeAttempt(),
-- but it recomputes it FROM the client-submitted game_state_snapshot —
-- the inputs themselves (cashOnHand, workInProgressCostToDate, etc.) are
-- still whatever the client hands over. This table closes that gap: each
-- cycle's decision is logged to the server as the game progresses, and
-- submit-attempt replays those decisions itself via challengeReplay.ts
-- rather than trusting the final snapshot at all.
--
-- One row per (challenge_attempt-in-progress) cycle. Keyed by
-- (challenge_id, player identity) rather than challenge_attempts.id,
-- because the attempt row doesn't exist yet until the run finishes —
-- moves are logged live, the attempt is inserted once at the end.

create table if not exists challenge_moves (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid not null references challenges(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  guest_name text,
  cycle_index integer not null check (cycle_index >= 1),
  invest_in_construction numeric not null check (invest_in_construction >= 0),
  invest_in_land numeric not null check (invest_in_land >= 0),
  logged_at timestamptz not null default now(),

  -- Same identity shape as challenge_attempts: exactly one of
  -- user_id / guest_name, never neither, never both.
  constraint challenge_moves_identity_check check (
    (user_id is not null and guest_name is null)
    or (user_id is null and guest_name is not null)
  )
);

create index if not exists challenge_moves_challenge_id_idx
  on challenge_moves (challenge_id);

-- One logged move per cycle per player per challenge. A resubmission of
-- the same cycle (retry, double-click) overwrites via upsert in the API
-- route rather than erroring, see log-challenge-move/route.ts.
create unique index if not exists challenge_moves_one_per_cycle_user
  on challenge_moves (challenge_id, user_id, cycle_index)
  where user_id is not null;

create unique index if not exists challenge_moves_one_per_cycle_guest
  on challenge_moves (challenge_id, guest_name, cycle_index)
  where guest_name is not null;

alter table challenge_moves enable row level security;

-- Deliberately no select/insert policy for authenticated or anon. Moves
-- are written and read exclusively via the service-role client
-- (log-challenge-move and submit-attempt routes), same trust boundary as
-- challenge_attempts' insert path, guest play has no auth.uid() to
-- check against, so RLS can't be the only gate here anyway. Unlike
-- challenge_attempts, there's no reason for this table to be publicly
-- readable: it's raw move-by-move input, not a result to compare.
