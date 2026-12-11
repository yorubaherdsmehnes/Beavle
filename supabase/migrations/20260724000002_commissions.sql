-- Commissions: the payout ledger. One row per paid entitlement grant
-- that traces back to a referral, written only by the Flutterwave/
-- Paystack webhook routes, right after they write the entitlements
-- row for that same payment event.
--
-- Same opacity as referrals: no select policy for authenticated at
-- all. Marketers never query this table directly, they only ever
-- see totals through get_my_marketer_stats() below.

create table if not exists commissions (
  id              uuid primary key default gen_random_uuid(),
  entitlement_id  uuid not null references entitlements (id) on delete cascade,
  marketer_id     uuid not null references marketers (id) on delete restrict,
  amount          numeric not null check (amount >= 0),
  status          text not null default 'pending'
                    check (status in ('pending', 'approved', 'paid')),
  created_at      timestamptz not null default now()
);

-- One commission per entitlement grant, a renewal mints a new
-- entitlements row (new tx_ref) and therefore a new commission row
-- naturally; this just stops the same grant being credited twice on
-- a webhook retry.
create unique index if not exists commissions_entitlement_id_unique_idx
  on commissions (entitlement_id);

create index if not exists commissions_marketer_id_idx
  on commissions (marketer_id);

alter table commissions enable row level security;

-- No policies for authenticated/anon, same reasoning as referrals.
-- Only service-role (webhooks, and a future admin payout route) can
-- read or write.

-- The only way a marketer ever learns anything about their referrals:
-- an aggregate, security-definer function that returns four numbers
-- and nothing joinable back to a person. No signup count is exposed
-- here on purpose, only paid conversions and commission totals.
create or replace function get_my_marketer_stats()
returns table (
  paid_conversions      bigint,
  commission_pending    numeric,
  commission_approved   numeric,
  commission_paid       numeric
)
language sql
stable
security definer
set search_path = public
as $$
  select
    count(c.id) filter (where c.status in ('pending', 'approved', 'paid')),
    coalesce(sum(c.amount) filter (where c.status = 'pending'), 0),
    coalesce(sum(c.amount) filter (where c.status = 'approved'), 0),
    coalesce(sum(c.amount) filter (where c.status = 'paid'), 0)
  from marketers m
  left join commissions c on c.marketer_id = m.id
  where m.user_id = auth.uid()
$$;

revoke all on function get_my_marketer_stats() from public;
grant execute on function get_my_marketer_stats() to authenticated;