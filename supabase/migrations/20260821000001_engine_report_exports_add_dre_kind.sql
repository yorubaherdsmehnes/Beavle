-- supabase/migrations/20260821000001_engine_report_exports_add_dre_kind.sql
--
-- The District Recommendation Engine's "Export PDF" button
-- (DistrictRecommendationEngine.tsx's exportAssessmentPDF ->
-- generateDreReportPdf.ts) previously logged nothing to Supabase at all
-- -- DRE sits outside src/app/(app) on purpose (see src/app/dre/page.tsx's
-- header comment) and so never went through EngineActionsMenu.tsx's
-- logReportExport() call the six real engines use. Rather than a
-- separate table (DRE's PDF export is the same shape of event -- "a PDF
-- was generated, log it" -- as the existing engine_report_exports rows),
-- this widens the same kind check constraint the 'funding' kind was
-- added to in 20260819180002_engine_report_exports_add_funding_kind.sql.

alter table public.engine_report_exports
  drop constraint if exists engine_report_exports_kind_check;

alter table public.engine_report_exports
  add constraint engine_report_exports_kind_check
  check (kind in ('viability', 'risk', 'compliance', 'funding', 'combined', 'dre'));
