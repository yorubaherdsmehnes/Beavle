-- Adds the plan_inapp placement (in-app banner on iDRAW: the
-- desktop editor and the phone flow, see PlanEditorRoute.tsx) to the
-- ad_placement enum. It already exists in the TS AdPlacement type
-- (src/lib/ads/adTypes.ts); without this value every query filtering on it
-- fails with Postgres 22P02 "invalid input value for enum ad_placement"
-- and the banner silently never renders (same gap as
-- 20260901000000_ad_placement_add_inpage.sql).
--
-- ALTER TYPE ... ADD VALUE cannot be used in the same transaction as a
-- statement that references the new value, so this migration only adds
-- the value -- nothing else should be appended below.

alter type ad_placement add value if not exists 'plan_inapp';
