-- 20260802000000_career_snapshots.sql granted select/insert to
-- `authenticated` but never granted anything to `service_role`. RLS-bypass
-- (which service_role does have) and plain table GRANTs are two separate
-- Postgres layers — bypassing RLS doesn't imply having privileges on the
-- table. /api/game/save-snapshot writes via the service-role client (see
-- save-snapshot/route.ts), so without this grant every insert there fails
-- with "permission denied for table career_snapshots", not an RLS error.
--
-- Matches the same fix already applied to ad_creatives, see
-- 20260901000007_ad_creatives_grant_delete.sql.

grant select, insert, update, delete on career_snapshots to service_role;
