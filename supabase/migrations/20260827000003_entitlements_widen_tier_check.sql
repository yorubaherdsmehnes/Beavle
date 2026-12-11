-- 20260827000001_entitlements_widen_tier_check.sql
--
-- Manifest §2/§7, Tier Restructure. Widens entitlements.tier from the
-- old 2-value check ('pro' | 'enterprise') to the 5 purchasable ranks
-- (everything in RANKED_TIERS except "starter" — starter/free is the
-- absence of a row, never a row value, same as before this migration).
--
-- NAMES: "new_engine" is a placeholder per the manifest's open naming
-- question — if it's renamed before ship, this constraint (and every
-- existing row using the old value) needs a follow-up migration.
--
-- CORRECTION (this migration originally shipped broken): the comment
-- above used to claim "'pro' or 'enterprise', both of which remain
-- valid values below" but the constraint actually only listed the five
-- NEW rank ids, dropping 'pro'/'enterprise' entirely. Since no backfill
-- migration exists anywhere in this repo to rewrite existing rows to a
-- new tier id, applying this migration against a database that already
-- has entitlement rows fails immediately with:
--   ERROR: check constraint "entitlements_tier_check" of relation
--   "entitlements" is violated by some row
-- because every pre-existing 'pro'/'enterprise' row violates the new
-- constraint the instant it's added. Fixed below by actually widening
-- (old values kept, new values added) instead of replacing — matching
-- what the comment always claimed this migration did. A follow-up
-- migration can drop 'pro'/'enterprise' once a real backfill (mapping
-- each old value to a chosen new rank id — still an open naming
-- question per the manifest's §9) has run and no row uses them anymore.
--
-- NOTE: this constraint governs what the entitlements TABLE will
-- accept. It does NOT, by itself, change what custom_access_token_hook
-- (20260722000001) writes into the JWT claim — that function must be
-- updated separately (see 20260827000002_custom_access_token_hook_ranked_tiers.sql)
-- or newly-inserted rows with a rank-3+ tier value will pass this
-- constraint but still resolve to the old 2-tier claim shape at auth
-- time. This is exactly the "looks done in TS but isn't actually live"
-- trap the manifest calls out in §7 — do not ship this migration alone
-- and assume gating is done.

ALTER TABLE entitlements
  DROP CONSTRAINT IF EXISTS entitlements_tier_check;

ALTER TABLE entitlements
  ADD CONSTRAINT entitlements_tier_check
  CHECK (tier IN ('pro', 'enterprise', 'new_engine', 'homes_pro', 'waves_basic', 'waves_team', 'waves_enterprise'));