-- 20261011000001_app_ratings_grants.sql
--
-- Fixes: "permission denied for table app_ratings" (42501) when the Legal page loads or saves the
-- "Rate eazybuild" rating.
--
-- 20260903000002_app_ratings.sql created the table and its RLS policies but never granted any table-level
-- privileges. Postgres checks GRANTs BEFORE RLS, so a signed-in user is refused outright before a single policy
-- is looked at. Same trap, same fix as 20261010000003_plan_layouts_grants.sql.
--
-- authenticated: select / insert / update, exactly what the three RLS policies allow (each scoped to
--   auth.uid() = user_id). There is no delete policy, so no delete grant. The page reads and upserts from the
--   browser client only.
-- anon: deliberately nothing. A rating belongs to a signed-in user.
-- service_role: full access (bypasses RLS, but still needs the base grant).
--
-- Safe to run more than once.

grant select, insert, update on public.app_ratings to authenticated;
grant select, insert, update, delete on public.app_ratings to service_role;
