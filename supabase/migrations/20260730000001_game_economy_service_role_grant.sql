-- 20260726000007_game_economy_table.sql created RLS policies for
-- game_economy (select for authenticated) and 20260727000007 later added
-- the missing `grant select ... to authenticated`, but both routes that
-- actually touch this table (GET and POST in
-- src/app/api/game/advance-macro-turn/route.ts) read/write it exclusively
-- via the service-role admin client, by design, the client is deliberately
-- select-only so it can never push its own macro_state_index.
--
-- RLS's BYPASSRLS attribute on service_role only skips row-level policies;
-- it does not confer the base table-level privilege. Since no migration in
-- this repo grants anything to service_role, every service-role query
-- against game_economy has been hitting 42501 permission denied for table
-- game_economy, same root cause as the game_careers/game_economy
-- `authenticated` grant gaps fixed in 20260727000006/20260727000007, just
-- for the other role.
--
-- Full grant (not just select) since the POST handler also updates
-- macro_state_index/macro_updated_at via the same admin client.

grant select, update on game_economy to service_role;