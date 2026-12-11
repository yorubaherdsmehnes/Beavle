-- Add Paystack as a second payment gateway alongside Flutterwave.
--
-- The original entitlements.source check constraint only allowed
-- ('flutterwave', 'comp'). Postgres check constraints can't be altered
-- in place, so we drop and recreate it with 'paystack' added. This is
-- additive only, existing rows are untouched, RLS policies are untouched.

alter table entitlements
  drop constraint if exists entitlements_source_check;

alter table entitlements
  add constraint entitlements_source_check
  check (source in ('flutterwave', 'paystack', 'comp'));
