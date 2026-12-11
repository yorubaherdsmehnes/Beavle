-- 20260830000001_entitlements_rename_began_to_begin.sql
--
-- Rebrand: the rank-1 tier's DB id "began" is renamed to "begin" to
-- match the product name BEGiN (formerly BEGAN — see rankedTiers.ts's
-- RANKED_TIERS and TierCard.tsx's copy, both updated in this same
-- change). Same widen/migrate/narrow shape as
-- 20260827000008_entitlements_rename_new_engine_to_began.sql, which did
-- the equivalent rename one step ago ("new_engine" -> "began") — this
-- is that same rename applied again, "began" -> "begin".
--
-- Written as a new migration rather than editing 20260827000008 in
-- place, for the same reason that file gave: it already shipped, so
-- rewriting migration history would break any environment that already
-- applied it.

-- 1. Widen the constraint to accept 'begin' alongside every existing
--    value, including the old 'began', so in-flight rows aren't
--    rejected mid-deploy.
ALTER TABLE entitlements
  DROP CONSTRAINT IF EXISTS entitlements_tier_check;

ALTER TABLE entitlements
  ADD CONSTRAINT entitlements_tier_check
  CHECK (tier IN ('pro', 'enterprise', 'began', 'begin', 'homes_pro', 'waves_basic', 'waves_team', 'waves_enterprise'));

-- 2. Migrate any existing 'began' rows to 'begin'.
UPDATE entitlements
  SET tier = 'begin'
  WHERE tier = 'began';

-- 3. Narrow the constraint again, dropping 'began' now that no row can
--    reference it. 'pro' and 'enterprise' stay — same transitional
--    legacy state every prior migration in this chain has left them in,
--    unrelated to this rename.
ALTER TABLE entitlements
  DROP CONSTRAINT IF EXISTS entitlements_tier_check;

ALTER TABLE entitlements
  ADD CONSTRAINT entitlements_tier_check
  CHECK (tier IN ('pro', 'enterprise', 'begin', 'homes_pro', 'waves_basic', 'waves_team', 'waves_enterprise'));
