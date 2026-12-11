-- Adds the idraw_plan_pdf placement: the sponsor strip on the last page of iDRAW's
-- "Download complete building plan" PDF (src/lib/ads/adTypes.ts).
--
-- Without this, GET /api/ads/idraw_plan_pdf fails with Postgres error 22P02
-- "invalid input value for enum ad_placement" and the export just downloads without an ad.
--
-- NOTE: ALTER TYPE ... ADD VALUE cannot be used in the same transaction as a statement that
-- references the new value, so this migration only adds the value. Nothing else goes below.

alter type ad_placement add value if not exists 'idraw_plan_pdf';
