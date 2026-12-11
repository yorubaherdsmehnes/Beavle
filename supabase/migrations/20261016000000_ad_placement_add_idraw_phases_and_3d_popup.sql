-- Adds the three new iDRAW phone-flow placements (src/lib/ads/adTypes.ts):
--   idraw_phase1    banner on steps 2 + 3 (Pick a shape, Your floor plan)
--   idraw_phase2    banner on steps 5 + 6 (Save your project, Estimated cost)
--   idraw_3d_popup  full ad that opens over step 4 (See it in 3D) when the user reaches it
--
-- Without these, GET /api/ads/<placement> and the admin ads page fail with Postgres error 22P02
-- "invalid input value for enum ad_placement" and the slot simply never renders.
--
-- NOTE: ALTER TYPE ... ADD VALUE cannot be used in the same transaction as a statement that
-- references the new value, so this migration only adds the values. Nothing else goes below.

alter type ad_placement add value if not exists 'idraw_phase1';
alter type ad_placement add value if not exists 'idraw_phase2';
alter type ad_placement add value if not exists 'idraw_3d_popup';
