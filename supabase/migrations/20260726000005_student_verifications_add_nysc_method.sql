-- Extends student_verifications (not a parallel table) to cover NYSC
-- corps members: a third `method` value, 'nysc_document'. Reuses the
-- exact same table shape, the same one-grant-per-user_id unique index,
-- the same RLS opacity posture, and the same admin approve/reject
-- routes (which already branch on `method` to decide the granted
-- program_type, see grantStudentEntitlement.ts). No new table, no new
-- routes beyond what Phase 1 already ships.

alter table student_verifications
  drop constraint if exists student_verifications_method_check;

alter table student_verifications
  add constraint student_verifications_method_check
  check (method in ('domain_otp', 'manual_document', 'nysc_document'));

comment on column student_verifications.method is
  'domain_otp = school-email one-time-code path (students only).
   manual_document = human-reviewed upload, for students without a
   school email. nysc_document = human-reviewed upload for NYSC corps
   members, their only path, since there is no NYSC equivalent of a
   school email domain to run an OTP check against.';