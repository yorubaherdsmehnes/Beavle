-- Item 18: CP (Career Points) ledger.
--
-- Deliberately append-only, no running-balance column. Balance is always
-- `sum(delta) where user_id = :id`, computed on read, this is the
-- "ledger as source of truth" model called out in the manifest, which
-- avoids the increment-in-place race condition a cached counter would
-- have under concurrent writes (two tasks completing at once, etc).
--
-- No UPDATE or DELETE policy is granted on purpose: entries are immutable.
-- A correction is a new offsetting entry (e.g. delta -50, reason
-- 'correction:duplicate_task'), never an edit of history.

create table if not exists cp_ledger (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references auth.users (id) on delete cascade,
  delta       numeric not null,          -- positive or negative
  reason      text not null,             -- short code, e.g. 'daily_task:complete'
  created_at  timestamptz not null default now()
);

-- Primary access pattern is "sum deltas for this user, most recent first" —
-- this index serves both getCpBalance and getCpHistory.
create index if not exists cp_ledger_user_id_created_at_idx
  on cp_ledger (user_id, created_at desc);

alter table cp_ledger enable row level security;

-- Users can read their own entries (for balance/history), and can insert
-- their own entries (mirrors the pattern game_careers already uses for
-- client-writable, RLS-scoped rows). No select/insert for other users'
-- rows; no update/delete policy exists for anyone via the anon/auth role.
create policy "Users can read own cp ledger"
  on cp_ledger for select
  using (auth.uid() = user_id);

create policy "Users can insert own cp ledger entries"
  on cp_ledger for insert
  with check (auth.uid() = user_id);

comment on table cp_ledger is
  'Append-only CP (Career Points) ledger. Balance is derived as
   sum(delta) per user, never stored directly, so it cannot drift from
   the entries that produced it. First real writer is item 19 (daily
   tasks); this migration intentionally ships with no CP-earning
   triggers wired up yet.';