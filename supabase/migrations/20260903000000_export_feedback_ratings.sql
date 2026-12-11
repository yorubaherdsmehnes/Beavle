-- supabase/migrations/20260903000000_export_feedback_ratings.sql
--
-- Star rating + optional short message submitted through
-- ExportRatingModal.tsx, gated by exportFeedbackGate.ts and logged via
-- logExportRating() in engine-session/client.ts. Signed-in users only --
-- ghost/guest users never write here (no user_id to attach it to; they
-- get routed to sign-up instead, see useExportRatingPrompt.ts).
--
-- Separate table from `feedback` (free-text, from the floating
-- FeedbackModal.tsx widget): this one is structured (rating + engine +
-- category), narrower in scope (specifically about an export just
-- taken), and system-prompted rather than user-initiated. Same
-- insert-only-by-owner RLS shape as `feedback`.
create table if not exists export_feedback_ratings (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users (id) on delete cascade,
  -- Matches EngineKind in exportFeedbackGate.ts.
  engine        text not null
    check (engine in ('viability', 'risk', 'compliance', 'funding', 'combined', 'data')),
  rating        smallint not null check (rating between 1 and 5),
  message       text,
  -- One of CATEGORY_TAGS in ExportRatingModal.tsx, only ever set when
  -- rating <= 3 (the modal only shows the tag picker then), null
  -- otherwise -- not enforced at the DB level since the tag list is a
  -- UI-owned, occasionally-edited concern, not a data invariant.
  category      text,
  created_at    timestamptz not null default now()
);

alter table export_feedback_ratings enable row level security;

create policy "Users can insert own export rating"
  on export_feedback_ratings for insert
  with check (auth.uid() = user_id);
