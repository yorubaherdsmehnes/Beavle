-- 20260805120003_marketer_referred_plays.sql
--
-- QuESTT spec v1 §9a, one row per marketer-referred play, recording
-- which bundle funded it and the commission owed. referring_marketer_id
-- is resolved from the EXISTING `referrals` table (see
-- src/lib/referral/attachReferral.ts) at play time, this migration does
-- not add any new referral-capture mechanism, the marketer attribution
-- already exists via the waves_ref cookie + attachReferral().

create table if not exists marketer_referred_plays (
  id uuid primary key default gen_random_uuid(),
  player_user_id uuid not null references auth.users(id) on delete cascade,
  referring_marketer_id uuid not null references marketers(id) on delete restrict,
  challenge_attempt_id uuid references challenge_attempts(id) on delete set null,
  bundle_purchased text not null
    check (bundle_purchased in ('200', '500', '1000', '2000')),
  effective_fee_this_play numeric not null check (effective_fee_this_play > 0),
  commission_paid numeric not null check (commission_paid >= 0),
  paid_at timestamptz not null default now()
);

create index if not exists marketer_referred_plays_marketer_idx
  on marketer_referred_plays (referring_marketer_id);

create index if not exists marketer_referred_plays_player_idx
  on marketer_referred_plays (player_user_id);

alter table marketer_referred_plays enable row level security;

-- No select/insert policy for authenticated or anon, written exclusively
-- by challengeAccessCheck.ts via the service-role client, at the same
-- point a play is debited from the wallet. A marketer's aggregate
-- earnings are surfaced through a stats function (mirroring
-- get_my_marketer_stats() used for subscription commissions), not by
-- reading this table directly, so no per-marketer select policy is
-- defined here either, keep individual referred-player identity fully
-- opaque to the marketer, same posture as the `referrals` table.
