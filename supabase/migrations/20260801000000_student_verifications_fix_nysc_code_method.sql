-- Fixes the 500 on POST /api/student/verify/nysc-code.
--
-- We hit two failed attempts at this already (23514 on ADD CONSTRAINT,
-- then a second 23514 on what turned out to be an UPDATE colliding with
-- the still-live old constraint) because the live DB has drifted from
-- what the repo's migration files claim, a seed row already has
-- method = 'nysc_code', which the repo's own migrations say shouldn't
-- be possible yet. Rather than guess the live constraint's exact
-- definition a third time, this version:
--
--   1. Never narrows the allowed method list, only widens it (adds
--      nysc_code, keeps everything previously allowed: domain_otp,
--      manual_document, nysc_document). A superset of an already-valid
--      constraint can't be violated by any existing row, by
--      definition, so this doesn't require knowing the live
--      definition or the live data up front.
--   2. Adds a pre-check that raises a clear, specific error listing
--      any method value that's still somehow not covered, instead of
--      a bare 23514 with no context, so if this *does* fail, the
--      error message itself tells us what to add, no round trip
--      needed.
--   3. Adds the nysc_state_code column the nysc-code route writes to,
--      which no prior migration created (confirmed absent from the
--      live schema).
--
-- Safe to re-run.

alter table student_verifications
  add column if not exists nysc_state_code text;

do $$
declare
  bad_methods text[];
begin
  select array_agg(distinct method)
    into bad_methods
    from student_verifications
    where method not in ('domain_otp', 'manual_document', 'nysc_document', 'nysc_code');

  if bad_methods is not null then
    raise exception
      'student_verifications has method value(s) not covered by this migration: %. Add these to the check constraint list below and re-run.',
      bad_methods;
  end if;
end $$;

alter table student_verifications
  drop constraint if exists student_verifications_method_check;

alter table student_verifications
  add constraint student_verifications_method_check
  check (method in ('domain_otp', 'manual_document', 'nysc_document', 'nysc_code'));

comment on column student_verifications.method is
  'domain_otp = school-email one-time-code path (students only).
   manual_document = human-reviewed upload path (legacy, students
   without a school email). nysc_document = legacy human-reviewed
   upload path for NYSC corps members, superseded by nysc_code, kept
   in the allowed list only because existing rows use it, not for new
   writes. nysc_code = human-reviewed NYSC state-code path for corps
   members (see src/app/api/student/verify/nysc-code/route.ts), the
   only NYSC path new submissions use.';

comment on column student_verifications.nysc_state_code is
  'Shape-validated NYSC state code (format XX/YYB/NNNN) submitted via
   the nysc-code verification path. Null for domain_otp/manual_document/
   nysc_document rows. Not cryptographically verified against NYSC
   systems, a human reviewer is the real gate, same as every other
   manual-review row.';