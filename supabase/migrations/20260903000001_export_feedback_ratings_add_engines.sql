-- supabase/migrations/20260903000001_export_feedback_ratings_add_engines.sql
--
-- BEGiN (BoQ Nigeria), QuESTT (share/PDF), and HOMES were just wired up to
-- notifyExport()/logExportRating() (see useExportRatingPrompt.ts call sites
-- in BoQNigeria.tsx, ReportsPanel.tsx, CareerCompletePhase.tsx, and
-- DistrictCardDetailBottom.tsx) but the original check constraint from
-- 20260903000000_export_feedback_ratings.sql only allowed the six
-- EngineActionsMenu engines. Widen it to match EngineKind in
-- exportFeedbackGate.ts rather than editing the original migration in
-- place.
alter table export_feedback_ratings
  drop constraint if exists export_feedback_ratings_engine_check;

alter table export_feedback_ratings
  add constraint export_feedback_ratings_engine_check
  check (engine in ('viability', 'risk', 'compliance', 'funding', 'combined', 'data', 'begin', 'quest', 'homes'));
