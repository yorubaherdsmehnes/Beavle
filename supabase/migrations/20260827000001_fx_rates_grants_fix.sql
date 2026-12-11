-- fx_rates was missing base table-level GRANTs. RLS policies alone are
-- not enough -- Postgres checks GRANTs first, then RLS on top. Without
-- this, every role (including anon) gets "permission denied for table
-- fx_rates" before RLS is even evaluated.

-- Browser reads (anon) and logged-in reads (authenticated) -- select only,
-- matches the fx_rates_select_all policy's intent.
grant select on public.fx_rates to anon, authenticated;

-- Service role needs full access (this is what the refresh/cron routes
-- use via getServiceRoleSupabaseClient(), which bypasses RLS entirely --
-- but still needs the base grant).
grant select, insert, update, delete on public.fx_rates to service_role;

-- Re-run the read check now that grants are in place:
set role anon;
select * from fx_rates;
reset role;
-- Expect: 3 rows, no error.