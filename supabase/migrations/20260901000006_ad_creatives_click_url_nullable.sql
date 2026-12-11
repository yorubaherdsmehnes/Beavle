-- 20260901000006_ad_creatives_click_url_nullable.sql
--
-- FIX: "Create failed" on every PDF placement (begin_pdf_export,
-- questt_pdf_export, engine_pdf_credit, engine_pdf_banner,
-- homes_pdf_printout, sim_png_export).
--
-- Root cause: click_url was defined NOT NULL in the original
-- 20260831000000_ads_system.sql. When CONTACT_ONLY_PLACEMENTS (= all
-- PDF_PLACEMENTS) were introduced in 20260901000005, the POST route was
-- updated to pass contact_phone/contact_email instead of click_url and
-- to insert NULL into click_url — but the NOT NULL constraint was never
-- dropped, so every insert for these placements hits:
--
--   null value in column "click_url" of relation "ad_creatives"
--   violates not-null constraint
--
-- …which the route catches and returns as the generic "Create failed".
--
-- Fix: make click_url nullable. A null click_url is valid and expected
-- for the CONTACT_ONLY_PLACEMENTS (PDF/PNG exports — a static exported
-- document has no surface for a click_url to be useful; contact details
-- are stored in contact_phone/contact_email instead). The NOT NULL
-- constraint was always wrong for this schema shape; it predated the
-- contact-only concept and was never updated when that concept was added.

alter table public.ad_creatives
  alter column click_url drop not null;
