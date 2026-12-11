-- Enterprise tier is now self-serve (₦25,000/mo via Paystack/Flutterwave
-- checkout, see /api/checkout/init and /api/checkout/init-paystack),
-- superseding the "sales-led only" decision from
-- 20260722000000_entitlements_add_tier.sql. That migration added a
-- constraint requiring source='comp' for any enterprise row; this
-- migration removes it so the payment webhooks can write
-- tier='enterprise' rows directly, same as they already do for 'pro'.
--
-- Comp grants (source='comp') can still be issued at either tier via
-- the existing /api/admin/grant-entitlement route — this migration only
-- removes the restriction, it doesn't touch that path.

alter table entitlements
  drop constraint if exists entitlements_enterprise_requires_comp;
