-- supabase/migrations/20260819180000_engine_run_history.sql
--
-- Durable counterpart to src/domains/reports/runHistoryLog.ts's
-- RunHistoryEntry / LOG_ENGINE_RUN action. Until now, every "save" a user
-- makes in Viability, Risk, or Funding Gap (the click that produces a
-- runId + savedAt, per ViabilityEngine.tsx/useRiskScoring.ts/
-- FundingGapEngine.tsx) only ever landed in the core store's in-memory
-- runHistory array, persisted client-side to localStorage
-- (waves_run_history_v1, see StoreProvider.tsx) -- never in Supabase.
-- That's fine for "survive a refresh on this device" but means a new
-- browser/device/incognito session sees zero history, and there's no
-- server-side record of what any user has ever saved.
--
-- This table is the write path that closes that gap: one row per
-- engine save, mirroring the RunHistoryEntry shape as jsonb (same
-- "store what was actually there" approach as engine_saved_sessions /
-- engine_report_exports) plus a few indexed columns for filtering
-- without unpacking the payload. Append-only, same as the in-memory
-- log it mirrors -- nothing ever updates or deletes a row here.
--
-- project_id stays text, not a foreign key: per runHistoryLog.ts's own
-- header comment, this app has no real project registry yet (Dim_Project
-- in exportPowerBiData.ts is still built from a placeholder). When a real
-- project table exists, this column should become a proper reference.

create table if not exists public.engine_run_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  -- Client-generated run id (crypto.randomUUID(), see each engine's save
  -- handler) -- kept as its own column, not just inside payload, so
  -- Funding Gap's derived_from_viability_run_id / derived_from_risk_run_id
  -- can be joined against it without unpacking jsonb.
  run_id uuid not null,
  project_id text not null,
  engine text not null
    check (engine in ('viability', 'risk', 'fundingGap')),
  -- Client-side savedAt (epoch ms, matches RunHistoryEntry.savedAt) --
  -- kept alongside created_at (server-side insert time) rather than
  -- replacing it, since the export/staleness logic in
  -- exportPowerBiData.ts compares savedAt values against each other, not
  -- against when the row happened to reach the server.
  saved_at timestamptz not null,
  -- The full RunHistoryEntry as sent by the client -- same shape
  -- toCsv()/exportPowerBiData.ts already reads client-side, so this can
  -- become the server-side source for that export without reshaping
  -- anything.
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (user_id, run_id)
);

create index if not exists engine_run_history_user_created_idx
  on public.engine_run_history (user_id, created_at desc);
create index if not exists engine_run_history_user_project_idx
  on public.engine_run_history (user_id, project_id);

alter table public.engine_run_history enable row level security;

-- Same per-user boundary as every other engine_* table: a user can only
-- see or create their own run history. No update/delete policy --
-- append-only, matching runHistoryReducer's in-memory behavior (nothing
-- ever removes or overwrites an entry).
create policy "Users can view their own run history"
  on public.engine_run_history
  for select
  using (auth.uid() = user_id);

create policy "Users can insert their own run history"
  on public.engine_run_history
  for insert
  with check (auth.uid() = user_id);

grant select, insert on public.engine_run_history to authenticated;
