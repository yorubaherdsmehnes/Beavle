-- 20261010000002_plan_layouts_grants.sql
--
-- Fixes: "permission denied for table plan_layouts" when saving an iDRAW project.
--
-- 20261005000000_plan_layouts.sql created the table and its four RLS policies,
-- but never granted any table-level privileges. Postgres checks GRANTs BEFORE
-- RLS, so a signed-in user is refused outright (42501) before a single policy
-- is looked at. Same trap, same fix as 20260722020000_engine_current_state_grants.sql
-- and 20260827000001_fx_rates_grants_fix.sql: tables made by a plain migration
-- don't pick up this project's default privileges.
--
-- authenticated: exactly what the RLS policies already allow (select / insert /
--   update / delete, each scoped to auth.uid() = user_id). iDRAW reads and writes
--   this table from the browser client only.
-- anon: deliberately nothing. A signed-out visitor has no user_id; iDRAW asks
--   them to sign up before saving.
-- service_role: full access (bypasses RLS, but still needs the base grant).
--
-- Safe to run more than once.

grant select, insert, update, delete on public.plan_layouts to authenticated;
grant select, insert, update, delete on public.plan_layouts to service_role;

-- Optional check, run in the SQL editor after applying. Replace the uuid with a
-- real user id from auth.users; expect no error and zero rows for a new user.
--   set role authenticated;
--   select set_config('request.jwt.claims', '{"sub":"<user-uuid>","role":"authenticated"}', true);
--   select count(*) from public.plan_layouts;
--   reset role;
