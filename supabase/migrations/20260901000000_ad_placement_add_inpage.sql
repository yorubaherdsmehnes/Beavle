-- Adds the in-page/mentor-tip placements that exist in the TS AdPlacement
-- type (src/lib/ads/adTypes.ts) but were never added to the ad_placement
-- enum created in 20260831000000_ads_system.sql. Without this, any query
-- filtering on these placement values (e.g. GET /api/ads/[placement])
-- fails with Postgres error 22P02 "invalid input value for enum
-- ad_placement".
--
-- NOTE: ALTER TYPE ... ADD VALUE cannot be used in the same transaction
-- as a statement that references the new value, so this migration only
-- adds the values — nothing else should be appended below.

alter type ad_placement add value if not exists 'profile_page';
alter type ad_placement add value if not exists 'begin_free';
alter type ad_placement add value if not exists 'begin_pdf_export';
alter type ad_placement add value if not exists 'homes_inapp';
alter type ad_placement add value if not exists 'questt_mentor_tip';
