-- Item 30, Named Save & Reload Sessions
--
-- Separate table from engine_current_state (Item 29). engine_current_state
-- is one silently-kept-in-sync row per user_id + engine_key; this table is
-- many explicit, named, user-triggered snapshots per user_id + engine_key,
-- each an independent row that's never overwritten in place (see
-- createSavedSession in src/lib/engine-session/client.ts, always an
-- insert, never an upsert).

create table if not exists public.engine_saved_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  engine_key text not null,
  label text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint engine_saved_sessions_engine_key_check
    check (engine_key in ('risk', 'viability', 'compliance', 'pps', 'pvs', 'operator', 'financial')),
  constraint engine_saved_sessions_label_not_blank
    check (btrim(label) <> '')
);

-- Every per-engine "Load a saved session" dropdown lists newest-first for
-- one user_id + engine_key; the consolidated Account view lists newest-
-- first for one user_id across every engine_key. This index serves both.
create index if not exists engine_saved_sessions_user_engine_created_idx
  on public.engine_saved_sessions (user_id, engine_key, created_at desc);

alter table public.engine_saved_sessions enable row level security;

-- Mirrors engine_current_state's own policy shape (see
-- 20260722010000_engine_current_state.sql), a user may only read, insert,
-- update (rename), or delete their own rows. No update-of-payload path is
-- exposed at the application layer (renameSavedSession only ever touches
-- label/updated_at, see client.ts), but the policy itself doesn't need to
-- know that; ownership is the only boundary that matters here.
create policy "Users can view their own saved sessions"
  on public.engine_saved_sessions
  for select
  using (auth.uid() = user_id);

create policy "Users can insert their own saved sessions"
  on public.engine_saved_sessions
  for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own saved sessions"
  on public.engine_saved_sessions
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own saved sessions"
  on public.engine_saved_sessions
  for delete
  using (auth.uid() = user_id);

grant select, insert, update, delete on public.engine_saved_sessions to authenticated;