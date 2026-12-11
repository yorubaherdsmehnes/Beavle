-- supabase/migrations/20260728000001_student_referral_credit.sql
--
-- Item 38, flat ₦10 marketer credit for a referral that results in a
-- verified student, tracked as its own table rather than a new column
-- on `referrals` or `marketers`, for two reasons:
--   1. It needs its own timestamp/audit trail independent of
--      commission (which already lives in a separate conversions-style
--      structure fed by marketer_timeseries's RPC).
--   2. A unique constraint on user_id is the simplest way to guarantee
--      "fires exactly once per verified student" (item 38's acceptance
--      criteria), one row can exist per referred user, full stop,
--      regardless of which verification path (OTP or manual/NYSC)
--      produced it.

create table if not exists marketer_student_credits (
  id            uuid primary key default gen_random_uuid(),
  marketer_id   uuid not null references marketers (id) on delete cascade,
  user_id       uuid not null references auth.users (id) on delete cascade,
  amount        numeric not null default 10,
  method        text not null check (method in ('domain_otp', 'manual_document', 'nysc_document')),
  created_at    timestamptz not null default now()
);

-- The actual double-credit guard: one credit per referred student,
-- ever, no matter which verification path they came through.
create unique index if not exists marketer_student_credits_user_id_unique_idx
  on marketer_student_credits (user_id);

create index if not exists marketer_student_credits_marketer_id_idx
  on marketer_student_credits (marketer_id);

alter table marketer_student_credits enable row level security;

-- Same read posture as `marketers` itself: a marketer can see their
-- own credits (needed for item 39's payable-balance calculation on
-- the client/dashboard side), never anyone else's. All writes happen
-- through the service-role client in creditStudentReferral.ts, no
-- insert/update/delete policy exists for authenticated or anon.
create policy "marketer can read own student credits"
  on marketer_student_credits
  for select
  using (
    marketer_id in (
      select id from marketers where user_id = auth.uid()
    )
  );