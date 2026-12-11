-- Adds questt_bankruptcy and questt_career_complete to the ad_placement
-- enum. These are new, dedicated in-page placements for QuESTT's two
-- phase-ending screens (BankruptcyPhase.tsx, CareerCompletePhase.tsx),
-- deliberately separate from both:
--   - sim_ingame       (the generic mobile-bar/desktop-rail unit that
--                        mounts once for the whole sim regardless of
--                        phase, see QuesttEngine.tsx)
--   - questt_mentor_tip (the sponsored line inside the Mentor modal)
--
-- Same gap this codebase has hit before (see
-- 20260901000000_ad_placement_add_inpage.sql's header): a placement
-- added to the TS AdPlacement union (src/lib/ads/adTypes.ts) without a
-- matching enum value makes every query filtering on it fail with
-- Postgres 22P02 "invalid input value for enum ad_placement" -- this
-- migration is that step for the two new values, done up front instead
-- of after the fact.
--
-- ALTER TYPE ... ADD VALUE cannot run in the same transaction as a
-- statement that references the new value, so this migration only adds
-- the values -- nothing else should be appended below.

alter type ad_placement add value if not exists 'questt_bankruptcy';
alter type ad_placement add value if not exists 'questt_career_complete';

-- Also closing the SAME gap for 'questt_pdf_export': it was added to
-- AD_PLACEMENTS/PDF_PLACEMENTS in adTypes.ts (career snapshot PDF ad)
-- but, unlike profile_page/begin_free/begin_pdf_export/homes_inapp/
-- questt_mentor_tip, it was never added to this enum in the earlier
-- migration -- found while auditing this file for the two placements
-- above. Same silent-failure shape as the questt_mentor_tip bug already
-- fixed once (see admin/ads/page.tsx's own comment on that): every read
-- against this placement has been 22P02-failing (caught server-side and
-- treated as "no live creative", so it just silently never rendered).
alter type ad_placement add value if not exists 'questt_pdf_export';
