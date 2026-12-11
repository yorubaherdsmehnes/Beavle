-- 20260904000000_comp_grants_backfill_waves_basic.sql
--
-- Backfill for the comp_grant_by_email.sql fix: that script used to
-- hardcode tier='waves_enterprise' for every comp grant. This migration
-- normalizes every EXISTING comp row (source='comp') to 'waves_basic',
-- regardless of what tier it currently holds — including rows that were
-- below waves_basic (e.g. 'begin', 'homes_pro'), per the decision that
-- all comp members should land on waves_basic uniformly, whether their
-- current grant is bigger or smaller than that.
--
-- Does not touch paid rows (source='flutterwave'/'paystack') or other
-- grant sources (source='student'/'nysc') — only source='comp'.

update entitlements
set tier = 'waves_basic'
where source = 'comp'
  and tier <> 'waves_basic';

-- ============================================================================
-- Optional: verify it worked
-- ============================================================================
-- select id, user_id, source, plan, tier, status, expires_at
-- from entitlements
-- where source = 'comp'
-- order by created_at desc;
