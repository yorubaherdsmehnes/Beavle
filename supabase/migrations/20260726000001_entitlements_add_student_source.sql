-- Add 'student' as a third entitlements.source, alongside the existing
-- flutterwave/paystack/comp paths. Postgres check constraints can't be
-- altered in place, so drop and recreate, same pattern as the Paystack
-- addition (20260714000000_entitlements_add_paystack.sql). Additive
-- only, existing rows and RLS policies are untouched.

alter table entitlements
  drop constraint if exists entitlements_source_check;

alter table entitlements
  add constraint entitlements_source_check
  check (source in ('flutterwave', 'paystack', 'comp', 'student'));

comment on column entitlements.source is
  'flutterwave/paystack (paid), comp (admin-granted), or student
   (auto-granted via the student verification pipeline). student rows
   are always tier=pro, plan=comp, expires_at = granted_at + 1 year,
   and are the only source ever written by
   /api/student/verify/confirm or the admin approve route. Everything
   downstream (isPro, getHighestLiveTier()) already just checks "any
   live row", a student row behaves exactly like a comp row with an
   expiry, no changes needed to access-check code.';