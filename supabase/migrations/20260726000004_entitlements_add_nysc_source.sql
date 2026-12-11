-- Add 'nysc' as a fourth entitlements.source, for corps members
-- verified via the manual-review path (no NYSC equivalent of a school
-- email domain exists, so there's no OTP variant for this source).
-- Same drop-and-recreate pattern as every prior addition to this
-- constraint.

alter table entitlements
  drop constraint if exists entitlements_source_check;

alter table entitlements
  add constraint entitlements_source_check
  check (source in ('flutterwave', 'paystack', 'comp', 'student', 'nysc'));

comment on column entitlements.source is
  'flutterwave/paystack (paid), comp (admin-granted), student
   (auto-granted via domain OTP or admin-approved manual review), or
   nysc (admin-approved manual review only, corps members have no
   school-email equivalent, so this source is always granted via
   /api/admin/student-verify/approve, never a self-serve confirm route).
   Both student and nysc rows are tier=pro, plan=comp, with a 12-month
   expiry from grant. Everything downstream (isPro, getHighestLiveTier())
   already just checks "any live row", no access-check code changes.';