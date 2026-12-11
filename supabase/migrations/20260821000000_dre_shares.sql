-- supabase/migrations/20260821000000_dre_shares.sql
--
-- Audit log for the District Recommendation Engine's "Share" button
-- (DistrictRecommendationEngine.tsx's shareSummary -> dreShare.ts's
-- shareText). DRE previously wrote nothing to Supabase at all -- it sits
-- outside src/app/(app) on purpose (see src/app/dre/page.tsx's header
-- comment) and so never went through EngineActionsMenu.tsx's
-- logReportExport()/logDataExport() calls the six real engines use.
-- Same shape/posture as those tables (engine_report_exports,
-- engine_data_exports): one row per completed share, fire-and-forget,
-- RLS scoped to the owning user.

create table if not exists public.dre_shares (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  district_name text not null,
  city text,
  scenario text,
  -- The exact plain-English brief that was shared (dreShare.ts's
  -- buildAiPrompt output), so a shared assessment can be reconstructed
  -- later without re-deriving it from engine_run_history.
  share_text text not null,
  created_at timestamptz not null default now(),
  constraint dre_shares_district_name_not_blank
    check (btrim(district_name) <> '')
);

create index if not exists dre_shares_user_created_idx
  on public.dre_shares (user_id, created_at desc);

alter table public.dre_shares enable row level security;

create policy "Users can view their own DRE shares"
  on public.dre_shares
  for select
  using (auth.uid() = user_id);

create policy "Users can insert their own DRE shares"
  on public.dre_shares
  for insert
  with check (auth.uid() = user_id);

grant select, insert on public.dre_shares to authenticated;
