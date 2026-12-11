-- 20260901030000_pricing_mirror_tables.sql
--
-- Mirrors the two JSON pricing sources of truth
-- (src/config/constants/pricing.json's rankedTiers,
-- src/config/constants/adPricing.json's rates) into Supabase, the same
-- way scripts/sync-ads-to-db.mjs already mirrors ads.json into
-- ad_creatives. Neither JSON file was previously readable from the DB
-- side at all — checkout/webhook routes verify against the in-process
-- TIER_AMOUNTS_NGN / PURCHASABLE_AD_CHANNEL_RATES_NGN constants (built
-- from these JSON files at module load, see tierPricing.ts and
-- adPricing.ts's own header comments), which is correct and stays the
-- source of truth for webhook amount verification. These two tables are
-- a READ-ONLY MIRROR for anything that wants to query current pricing
-- from SQL (reporting, admin dashboards querying Supabase directly,
-- future RPCs) without shipping a second copy of the JSON — pushed by
-- scripts/sync-pricing-to-db.mjs, same "explicit only, never wired into
-- build" posture as sync-ads-to-db.mjs (see that script's own header
-- for why).
--
-- Not FK'd into checkout/webhook code paths on purpose — changing that
-- would mean a config edit takes effect the instant the sync script
-- runs, bypassing the deliberate "next deploy" boundary every other
-- constants domain has. If/when that tradeoff is wanted, this is the
-- table to read from instead of TIER_AMOUNTS_NGN, but that's a separate
-- decision from just making the numbers visible in Supabase.

create table if not exists public.tier_pricing (
  id text primary key,               -- RankedTierId, e.g. "begin", "waves_team"
  rank smallint not null,
  display_name text not null,
  price_ngn integer,                 -- null = not purchasable (starter/free, waves_enterprise/contact sales)
  updated_at timestamptz not null default now()
);

create table if not exists public.ad_placement_pricing (
  placement ad_placement primary key,
  price_ngn integer not null,
  updated_at timestamptz not null default now()
);

alter table public.tier_pricing enable row level security;
alter table public.ad_placement_pricing enable row level security;

-- Same posture as the ads-system tables: all writes go through the sync
-- script's service-role client, no anon policies. Both are safe to
-- expose for public SELECT (pricing is not sensitive — it's shown on
-- /plans and the admin ads page today), so unlike ad_creatives this
-- adds a public read policy alongside the service-role grant.
--
-- CREATE POLICY has no IF NOT EXISTS form (unlike CREATE TABLE/ALTER
-- TYPE above) — DROP POLICY IF EXISTS + CREATE POLICY is the standard
-- idempotent-migration pattern for this instead.
drop policy if exists "tier_pricing readable by anyone" on public.tier_pricing;
create policy "tier_pricing readable by anyone"
  on public.tier_pricing for select
  using (true);

drop policy if exists "ad_placement_pricing readable by anyone" on public.ad_placement_pricing;
create policy "ad_placement_pricing readable by anyone"
  on public.ad_placement_pricing for select
  using (true);

grant select on public.tier_pricing to anon, authenticated;
grant select on public.ad_placement_pricing to anon, authenticated;
grant select, insert, update on public.tier_pricing to service_role;
grant select, insert, update on public.ad_placement_pricing to service_role;