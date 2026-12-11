-- supabase/migrations/20260728000000_feedback_add_status.sql
--
-- Item 35, the feedback table has no read/unread or resolved concept
-- at all (confirmed by reading 20260726000009_feedback_table.sql, id,
-- user_id, message, page_context, created_at, nothing else), so the
-- manifest's "add a minimal column if not" branch applies. Three
-- states rather than a boolean, since "seen but not yet acted on" is a
-- real, useful distinct state for triage separate from "fully done".
--
-- No new RLS policy needed: the existing table has no select/update
-- policy for the authenticated role at all (by design, see that
-- migration's comments), and the admin feedback route reads/writes
-- through the service-role client, which bypasses RLS entirely. This
-- column is simply invisible to the app's normal user-facing paths.

alter table feedback
  add column if not exists status text not null default 'unread'
    check (status in ('unread', 'read', 'resolved'));

create index if not exists feedback_status_created_at_idx
  on feedback (status, created_at desc);