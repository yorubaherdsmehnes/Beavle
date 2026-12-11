-- student-documents bucket: private (unlike avatars), same
-- ${user_id}/... ownership pattern as 20260715000001_avatars_storage.sql,
-- but no public-read policy. Only the uploading user (insert) and
-- service-role (select, for admin review) can touch it.

insert into storage.buckets (id, name, public)
values ('student-documents', 'student-documents', false)
on conflict (id) do nothing;

create policy "Users can upload their own verification document"
  on storage.objects for insert
  with check (
    bucket_id = 'student-documents'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Deliberately no select policy for authenticated/anon, once uploaded,
-- a user can't re-download their own document via the client; only
-- service-role (the admin review routes) reads this bucket. This
-- matches the "no policies for anon/authenticated" opacity posture on
-- student_verifications itself.