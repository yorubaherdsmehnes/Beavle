-- 20260805120002_challenge_credits.sql
--
-- QuESTT spec v1 §9/§9b, one unified table covering both the organic
-- free-allowance/credit lane and the marketer-referred prepaid-wallet
-- lane, per the spec's explicit instruction not to build two separate
-- systems. challengeAccessCheck.ts is the only code path that should
-- read/write this table.

create table if not exists challenge_credits (
  user_id uuid primary key references auth.users(id) on delete cascade,
  credits_remaining integer not null default 0
    check (credits_remaining >= 0),
  wallet_balance_naira numeric not null default 0
    check (wallet_balance_naira >= 0),
  free_plays_used_this_period integer not null default 0
    check (free_plays_used_this_period >= 0),
  free_period_started_at timestamptz not null default now(),
  unlimited_via_subscription boolean not null default false,
  updated_at timestamptz not null default now()
);

alter table challenge_credits enable row level security;

-- A user can read their own balance (for displaying "you have N free
-- plays left" / wallet balance in the UI). All writes go through
-- challengeAccessCheck.ts using the service-role client, debiting a
-- wallet or incrementing free-play usage is never something the client
-- does directly, same trust boundary as everything else money-adjacent
-- in this schema.
create policy "user can read own challenge credits"
  on challenge_credits for select
  using (auth.uid() = user_id);
