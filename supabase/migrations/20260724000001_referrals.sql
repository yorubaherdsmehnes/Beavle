-- Referrals: which marketer brought in which user. Written exactly
-- once, server-side, by /api/referral/attach, never by the client
-- directly, and never editable after the fact.
--
-- Deliberately no select policy for the authenticated role at all.
-- Unlike entitlements (where a user can read their own row), this
-- table stays fully opaque to everyone but service-role, including
-- the referred user and the marketer. Marketers only ever see
-- aggregate numbers via get_my_marketer_stats() (see the commissions
-- migration), never who was referred.

create table if not exists referrals (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  marketer_id  uuid not null references marketers (id) on delete restrict,
  code         text not null,
  created_at   timestamptz not null default now()
);

create index if not exists referrals_marketer_id_idx
  on referrals (marketer_id);

alter table referrals enable row level security;

-- No policies at all for authenticated/anon, select, insert, update,
-- delete are all denied by default once RLS is on and no policy
-- matches. Only the service-role key (used exclusively by
-- /api/referral/attach) can read or write this table.