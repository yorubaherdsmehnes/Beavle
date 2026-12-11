-- Same gap class as 20260901000001_ads_system_service_role_grants.sql:
-- RLS enabled on advertiser_inquiries with no matching policy means a
-- role with no table-level GRANT gets a flat 42501 ("permission denied
-- for table advertiser_inquiries") the first time any of these routes
-- run, RLS is never even reached. Granting up front here instead of
-- waiting to hit that in production.
--
-- src/app/api/ads/inquiry/route.ts (insert, the public intake write),
-- src/app/api/admin/ads/inquiries/route.ts (select, the admin list;
--   update, marking invoiced/paid/declined and editing admin_notes)
grant select, insert, update on advertiser_inquiries to service_role;

-- src/app/api/admin/ads/inquiries/route.ts PATCH writes an audit trail
-- entry for every status/notes change, same posture as
-- ad_creatives' admin PATCH route.
grant select, insert on admin_action_log to service_role;