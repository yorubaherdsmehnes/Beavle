-- Feedback: free-text feedback submitted by signed-in users from
-- anywhere in the app (via FeedbackModal.tsx -> /api/feedback). Records
-- which section/engine the user was on when they submitted, captured
-- automatically rather than asked for.
--
-- Insert-only from the app, same shape as profiles: users can create
-- their own row but never read, edit, or delete it back through the
-- app. Review happens via the dashboard or a service-role key, not
-- the app itself.

create table if not exists feedback (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users (id) on delete cascade,
  message       text not null,
  page_context  text,
  created_at    timestamptz not null default now()
);

alter table feedback enable row level security;

-- Users can submit feedback as themselves, but cannot read, update, or
-- delete any feedback row (their own or anyone else's) through the
-- authenticated role, no select/update/delete policy exists on purpose.
create policy "Users can insert own feedback"
  on feedback for insert
  with check (auth.uid() = user_id);