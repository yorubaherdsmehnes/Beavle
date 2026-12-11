-- supabase/migrations/20260819180002_engine_report_exports_add_funding_kind.sql
--
-- Bug fix: engine_report_exports.kind's check constraint (see
-- 20260815000000_engine_report_exports.sql) only allowed
-- 'viability' | 'risk' | 'compliance' | 'combined'. But
-- src/lib/engine-session/client.ts's ReportExportKind type -- and
-- EngineActionsMenu.tsx's handleConfirmExport, which logs a "funding"
-- kind whenever the standalone Funding Gap PDF is exported -- has always
-- included 'funding'. Every Funding-Gap-only PDF export has therefore
-- been silently failing to insert its audit row (logReportExport catches
-- and logs the error, never surfaces it to the user, so this went
-- unnoticed). Widening the constraint to match what the app actually
-- sends.

alter table public.engine_report_exports
  drop constraint if exists engine_report_exports_kind_check;

alter table public.engine_report_exports
  add constraint engine_report_exports_kind_check
  check (kind in ('viability', 'risk', 'compliance', 'funding', 'combined'));
