-- Career snapshots: one row per "Share my progress" or "Start New Career"
-- event. Separate from game_careers (which holds the LIVE, continuously
-- overwritten career row) because this is an append-only event log, we
-- want a row per share/reset, not one row that keeps getting clobbered.
--
-- career_state carries the JSON copy of the career at the moment of the
-- event; pdf_path points at the matching PDF in the `career-snapshots`
-- Storage bucket. Both are written together by /api/game/save-snapshot.

create table if not exists career_snapshots (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users (id) on delete cascade,
  event_type    text not null check (event_type in ('share', 'new_career')),
  career_state  jsonb not null,
  pdf_path      text,                       -- storage object path, null if PDF upload failed
  created_at    timestamptz not null default now()
);

create index if not exists career_snapshots_user_id_created_at_idx
  on career_snapshots (user_id, created_at desc);

alter table career_snapshots enable row level security;

-- Owner-only, and append-only from the client's perspective, no update or
-- delete policy, matching game_careers' own "no delete grant" convention.
-- Writes actually happen via the service-role client in the API route (see
-- save-snapshot/route.ts), so these SELECT/INSERT policies mainly cover a
-- future case where a client ever reads its own history directly.
create policy "Users can read own career snapshots"
  on career_snapshots for select
  using (auth.uid() = user_id);

create policy "Users can insert own career snapshots"
  on career_snapshots for insert
  with check (auth.uid() = user_id);

grant select, insert on career_snapshots to authenticated;
-- No grant to authenticated for the table beyond select/insert, and the
-- actual insert used by the API route runs as service_role (bypasses RLS
-- entirely), same pattern as game_careers' save-career route.

-- Private bucket for the PDF snapshots. Not public, PDFs contain a
-- player's financial career data, same sensitivity as career_state itself.
insert into storage.buckets (id, name, public)
values ('career-snapshots', 'career-snapshots', false)
on conflict (id) do nothing;

-- Objects are stored under `${user_id}/...` (see save-snapshot/route.ts),
-- so folder-name-equals-uid is what these policies check, same pattern
-- Supabase's own docs use for per-user private storage.
create policy "Users can read own career snapshot pdfs"
  on storage.objects for select
  using (
    bucket_id = 'career-snapshots'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- No client-side insert policy: uploads happen via the service-role client
-- in the API route only, same as the table above.
