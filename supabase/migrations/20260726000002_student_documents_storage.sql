-- One row per user who has ever attempted student verification. The
-- unique index on user_id is what actually enforces "one free year per
-- person", a person can generate a second school email but can't get
-- a second auth.users row without a new account, and a new account
-- doesn't carry over an existing entitlement, so cycling accounts only
-- re-earns a free year, which this index blocks per account.
--
-- Method also doubles as the program type today: 'domain_otp' and
-- 'manual_document' are both student-program methods. NYSC verification
-- (20260726000004) extends this same table with a third method,
-- 'nysc_document', rather than a parallel table, same shape, same
-- one-grant-per-user_id enforcement, same admin-review posture.

create table if not exists student_verifications (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references auth.users (id) on delete cascade,
  school_email       text,          -- null for manual_document / nysc_document methods
  school_domain      text,          -- null for manual_document / nysc_document methods
  method             text not null check (method in ('domain_otp', 'manual_document')),
  status             text not null default 'pending'
                       check (status in ('pending', 'verified', 'rejected')),
  otp_code_hash      text,          -- null once method flips to manual_document
  otp_expires_at     timestamptz,
  document_path      text,          -- storage path, manual_document only
  verified_at        timestamptz,
  decided_by         text,          -- admin email, manual_document only, audit trail
  created_at         timestamptz not null default now()
);

comment on column student_verifications.method is
  'domain_otp = school-email one-time-code path. manual_document =
   human-reviewed upload path, used both for students without a school
   email and (once 20260726000004 lands) for NYSC corps members via
   program_type=''nysc''. See that migration for the nysc_document
   method value and the program_type column it adds.';

-- The actual "one free year, ever" enforcement. A user who has a row
-- here at all, verified, pending, or rejected, cannot start a new
-- attempt. Rejected is included on purpose: a rejected manual review
-- shouldn't be retriable without a human re-opening it, same posture
-- as marketer invite requests.
create unique index if not exists student_verifications_user_id_unique_idx
  on student_verifications (user_id);

alter table student_verifications enable row level security;

-- Same opacity posture as referrals/commissions: no policies for
-- anon/authenticated. Only service-role (the API routes below) reads
-- or writes this table.