-- 20260827000005_entitlements_rename_new_engine_to_began.sql
--
-- Manifest §9 naming decision: the rank-1 tier (formerly the placeholder
-- "new_engine") is named BEGAN. DB id: "began" (lowercase, matches the
-- id casing convention of every other RankedTierId — homes_pro,
-- waves_basic, etc. — display casing "BEGAN" lives in rankedTiers.ts's
-- displayName field, not in the DB value).
--
-- Written as a NEW migration rather than editing 20260827000003 in
-- place: that migration already shipped (added 'new_engine' to the live
-- CHECK constraint), so rewriting it here would silently change
-- migration history for any environment that already applied it.
-- Renaming after the fact needs three steps in order — widen, migrate,
-- narrow — not a find-and-replace on the old file.
--
-- Safe to run whether or not any row has ever actually used
-- 'new_engine' — no rows currently should have (checkout/webhook code
-- was updated to use 'began' from rankedTiers.ts before this ships),
-- but the UPDATE below is a no-op if none exist, and running it is
-- cheaper than assuming.

-- 1. Widen the constraint to accept 'began' alongside the existing
--    values (including the old placeholder, still allowed for one more
--    migration so in-flight rows aren't rejected mid-deploy).
ALTER TABLE entitlements
  DROP CONSTRAINT IF EXISTS entitlements_tier_check;

ALTER TABLE entitlements
  ADD CONSTRAINT entitlements_tier_check
  CHECK (tier IN ('pro', 'enterprise', 'new_engine', 'began', 'homes_pro', 'waves_basic', 'waves_team', 'waves_enterprise'));

-- 2. Migrate any existing 'new_engine' rows to 'began'.
UPDATE entitlements
  SET tier = 'began'
  WHERE tier = 'new_engine';

-- 3. Narrow the constraint again, dropping the old placeholder now that
--    no row can reference it.
ALTER TABLE entitlements
  DROP CONSTRAINT IF EXISTS entitlements_tier_check;

ALTER TABLE entitlements
  ADD CONSTRAINT entitlements_tier_check
  CHECK (tier IN ('pro', 'enterprise', 'began', 'homes_pro', 'waves_basic', 'waves_team', 'waves_enterprise'));

-- NOTE: 'pro' and 'enterprise' (the original 2-tier values) are still
-- allowed here on purpose — same transitional state 20260827000003 left
-- them in. Dropping those is a separate decision (still open — see the
-- manifest's §6/§7 backfill question) and shouldn't be bundled into a
-- naming-only migration.
