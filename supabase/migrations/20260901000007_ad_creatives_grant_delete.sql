-- 20260901000007_ad_creatives_grant_delete.sql
--
-- FIX: "Delete failed" / "Remove permanently" silently failing on the
-- admin ads page.
--
-- Root cause: 20260901000001_ads_system_service_role_grants.sql granted
-- service_role only SELECT, INSERT, UPDATE on ad_creatives — DELETE was
-- never included. The comment in that migration explicitly derived
-- privileges from "what each route actually calls", but missed that
-- DELETE /api/admin/ads/creatives is a route that calls .delete() on the
-- table.
--
-- Without DELETE privilege, every call to that route from
-- deleteCreativeForever() or removeCreativeCompletely() hits Postgres
-- error 42501 "permission denied for table ad_creatives", which the
-- route catches and returns as the generic { error: "Delete failed" }.
-- The "Archive this creative before permanently deleting it" 409 guard
-- never even runs — the delete fails before reaching the row.
--
-- Also grants DELETE on ad_impressions: when an ad_creative row is
-- deleted, the ON DELETE CASCADE on ad_impressions.ad_creative_id fires
-- a cascaded delete on that table too. Cascade deletes run under the
-- deleting role's privileges — service_role needs DELETE on
-- ad_impressions for the cascade to succeed, or the whole delete
-- transaction rolls back.

grant delete on ad_creatives to service_role;
grant delete on ad_impressions to service_role;