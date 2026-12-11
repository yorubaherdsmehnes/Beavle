-- supabase/migrations/20260819180001_engine_data_exports.sql
--
-- Audit log for the three raw-data export buttons (Export data .xlsx,
-- Export data .csv, Export portfolio Power BI -- see
-- EngineActionsMenu.tsx / ExportDataModal.tsx), which previously wrote
-- nothing to Supabase at all: the PDF export path already logs to
-- engine_report_exports (20260815000000_engine_report_exports.sql) via
-- logReportExport(), but that table's `kind` check only allows
-- 'viability' | 'risk' | 'compliance' | 'combined' -- no room for a data
-- format, and it's scoped to "what sections went into this PDF," not
-- "which file format did they download." A separate table matches that
-- separate concern rather than overloading engine_report_exports.

create table if not exists public.engine_data_exports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  -- 'xlsx' / 'csv' -> single-project snapshot (buildExportDataset).
  -- 'powerbi_zip' -> the runHistory portfolio zip (exportPowerBiData).
  format text not null
    check (format in ('xlsx', 'csv', 'powerbi_zip')),
  file_name text not null,
  -- Row/project counts at export time, not the full dataset -- unlike
  -- engine_report_exports (which stores the exact PDF payload for
  -- reference), a data export's payload is either a single project's
  -- snapshot or the entire portfolio, both already reconstructable from
  -- engine_run_history above; duplicating either wholesale here would
  -- just be a second copy to keep in sync for no read path that needs it.
  row_count integer,
  created_at timestamptz not null default now(),
  constraint engine_data_exports_file_name_not_blank
    check (btrim(file_name) <> '')
);

create index if not exists engine_data_exports_user_created_idx
  on public.engine_data_exports (user_id, created_at desc);

alter table public.engine_data_exports enable row level security;

create policy "Users can view their own data exports"
  on public.engine_data_exports
  for select
  using (auth.uid() = user_id);

create policy "Users can insert their own data exports"
  on public.engine_data_exports
  for insert
  with check (auth.uid() = user_id);

grant select, insert on public.engine_data_exports to authenticated;
