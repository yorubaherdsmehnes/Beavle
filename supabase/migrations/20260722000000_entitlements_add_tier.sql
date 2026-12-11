-- Item 24, Entitlement Tier Model.
--
-- Adds `tier` to entitlements: 'pro' or 'enterprise'. A row's tier answers
-- "what does this specific grant unlock", distinct from `plan` (which
-- billing cadence/comp reason it is) and `source` (which system wrote it).
--
-- Free is NOT a tier value here on purpose, free is simply "no live
-- entitlement row exists for this user." That mirrors how isPro already
-- works today (isPro = "does a live row exist", not a row with plan='free').
-- A user's *effective* tier is derived (see the updated
-- custom_access_token_hook migration and getHighestLiveTier() in
-- entitlements.types.ts) as the highest tier among their live rows, or
-- 'free' if they have none.
--
-- Existing rows all predate this column and are all Pro-equivalent
-- (Flutterwave/Paystack subscriptions, or comp grants issued under the
-- old binary model), defaulting existing rows to 'pro' is correct and
-- requires no backfill logic beyond the column default itself.

alter table entitlements
  add column if not exists tier text not null default 'pro'
    check (tier in ('pro', 'enterprise'));

comment on column entitlements.tier is
  'What this grant unlocks: pro or enterprise. Not free, free is the absence of any live row. A user''s effective tier is the highest tier among their live (status=active, unexpired) rows.';

-- Enterprise grants are sales-led only (Item 24 background), always
-- source='comp', never a paid gateway. Encode that so a future webhook
-- change can't accidentally mint an enterprise row without a human in the
-- loop, without touching the existing flutterwave/paystack paths at all.
alter table entitlements
  drop constraint if exists entitlements_enterprise_requires_comp;

alter table entitlements
  add constraint entitlements_enterprise_requires_comp
  check (tier <> 'enterprise' or source = 'comp');