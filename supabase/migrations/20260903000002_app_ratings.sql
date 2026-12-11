-- supabase/migrations/20260904000000_app_ratings.sql
--
-- Star rating + optional short review submitted from the "Rate Wave"
-- card on the account profile page (AppRatingCard.tsx), logged via
-- logAppRating() in engine-session/client.ts.
--
-- Distinct from export_feedback_ratings: that table is per-export,
-- system-prompted, and append-only (many rows per user over time).
-- This one is a single overall opinion of the app as a whole,
-- user-initiated from their profile, and editable -- one row per user,
-- upserted on resubmit, hence the unique constraint on user_id and the
-- update policy alongside insert.
create table if not exists app_ratings (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users (id) on delete cascade,
  rating        smallint not null check (rating between 1 and 5),
  message       text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (user_id)
);

alter table app_ratings enable row level security;

create policy "Users can view own app rating"
  on app_ratings for select
  using (auth.uid() = user_id);

create policy "Users can insert own app rating"
  on app_ratings for insert
  with check (auth.uid() = user_id);

create policy "Users can update own app rating"
  on app_ratings for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
