-- supabase/migrations/20260815000000_engine_report_exports.sql
--
-- Logs every PDF export a user generates (Compliance/Viability/Risk
-- report, in any combination the ExportKind covers), as a JSON snapshot
-- of exactly what went into that PDF -- so exports have the same
-- "point-in-time copy, stored as jsonb" durability engine_saved_sessions
-- already gives named saves (see 20260723000000_engine_saved_sessions.sql).
--
-- Separate table from both engine_current_state (Item 29, one live row
-- per engine) and engine_saved_sessions (Item 30, named snapshots a user
-- explicitly creates to reload later). This table is neither: it's a
-- write-once audit trail of "a PDF was generated, here's what it
-- contained," triggered by EngineActionsMenu.handleConfirmExport, never
-- read back into the app to restore state.

create table if not exists public.engine_report_exports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  -- Which section(s) the exported PDF contained -- mirrors the
  -- `ExportKind` union in src/domains/viability/utils/buildExportFileName.ts.
  kind text not null
    check (kind in ('viability', 'risk', 'compliance', 'combined')),
  file_name text not null,
  -- The exact snapshots handed to generateViabilityReportPdf() for this
  -- export, e.g. { "viability": {...}, "risk": {...}, "compliance": null }
  -- -- whichever of the three were non-null for this `kind`. Opaque jsonb,
  -- same "just store what was actually there" approach the saved-sessions
  -- payload column already uses.
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint engine_report_exports_file_name_not_blank
    check (btrim(file_name) <> '')
);

-- Every read is "this user's export history, newest first," either
-- per-kind (an Account view filter) or across every kind.
create index if not exists engine_report_exports_user_created_idx
  on public.engine_report_exports (user_id, created_at desc);

alter table public.engine_report_exports enable row level security;

-- Same per-user boundary as engine_current_state / engine_saved_sessions:
-- a user can only see or create their own export log entries. No update
-- policy -- an export log entry is immutable once written, there's no
-- "rename" or "edit" concept for it the way a saved session has. No
-- delete policy either: deliberately, this is meant to be a durable
-- record of what was actually exported, not something the user can
-- silently erase from their own history.
create policy "Users can view their own report exports"
  on public.engine_report_exports
  for select
  using (auth.uid() = user_id);

create policy "Users can insert their own report exports"
  on public.engine_report_exports
  for insert
  with check (auth.uid() = user_id);

-- Table-level grants: this table is created via a plain migration, so it
-- doesn't inherit the Studio-provisioned default privileges the way some
-- older tables here do (see 20260722020000_engine_current_state_grants.sql
-- for the fuller explanation). authenticated gets exactly select+insert,
-- matching the two policies above -- no update/delete grant, since
-- there's no policy that would allow either anyway. anon gets nothing:
-- an unauthenticated session has no user_id to key on, so there's no
-- legitimate anon write path here, same reasoning as the other engine
-- tables.
grant select, insert on public.engine_report_exports to authenticated;