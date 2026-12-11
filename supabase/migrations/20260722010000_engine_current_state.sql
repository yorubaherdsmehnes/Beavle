-- supabase/migrations/20260722010000_engine_current_state.sql
--
-- Item 29, Persistent Engine Input State.
--
-- One live row per (user_id, engine_key): the current in-progress inputs
-- for whichever engine, stored as an opaque jsonb payload. Overwritten in
-- place as the user types (debounced client-side, see
-- src/hooks/useEngineSession.ts), so this is NOT a history of past
-- sessions, just "what's currently on the screen for this engine."
--
-- Deliberately kept separate from StoreProvider.tsx's existing in-memory
-- cross-engine reducer (last-run results, inter-engine link toggles) —
-- that reducer answers "what did an engine last produce, and is it linked
-- into another engine's calculation," which is a different question from
-- "what has the user currently typed into this engine's fields, not yet
-- run." See the comment in StoreProvider.tsx for the fuller reasoning.
--
-- Item 30 (Named Save & Reload Sessions) is expected to add its own,
-- differently-keyed table for actual named snapshots, reusing the same
-- read/write/delete helpers in src/lib/engine-session rather than this
-- table, this table only ever holds one row per user per engine.

create table if not exists engine_current_state (
  user_id uuid not null references auth.users(id) on delete cascade,
  engine_key text not null check (
    engine_key in (
      'risk',
      'viability',
      'compliance',
      'pps',
      'pvs',
      'operator',
      'financial'
    )
  ),
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, engine_key)
);

alter table engine_current_state enable row level security;

-- Same per-user boundary as entitlements and every other user-scoped
-- table here: a user can only ever see/write/clear their own in-progress
-- engine state, never anyone else's.
create policy "engine_current_state_select_own"
  on engine_current_state for select
  using (auth.uid() = user_id);

create policy "engine_current_state_insert_own"
  on engine_current_state for insert
  with check (auth.uid() = user_id);

create policy "engine_current_state_update_own"
  on engine_current_state for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "engine_current_state_delete_own"
  on engine_current_state for delete
  using (auth.uid() = user_id);

-- Every read this table ever serves is "give me this user's row(s)" —
-- the primary key already covers the (user_id, engine_key) lookup, this
-- just helps the rare `select * where user_id = ...` across all engines.
create index if not exists engine_current_state_user_id_idx
  on engine_current_state (user_id);