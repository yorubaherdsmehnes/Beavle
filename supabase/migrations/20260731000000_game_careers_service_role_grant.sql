-- 20260727000006 granted select/insert/update on game_careers to
-- `authenticated`, but never to `service_role`, and save-career/route.ts
-- does its upsert via the SERVICE ROLE client (getServiceRoleSupabaseClient()),
-- not the session-aware one. Same gap as game_economy
-- (20260730000001_game_economy_service_role_grant.sql): service_role
-- bypasses RLS, but RLS and the table-level GRANT are separate layers in
-- Postgres, without the grant, the upsert 42501s ("permission denied for
-- table game_careers") before RLS is ever evaluated, and the client only
-- ever sees the route's generic "Save failed" message.
--
-- select: not currently used by this route, but harmless/future-proofing
-- for any other service-role read of this table (e.g. an admin tool).
-- insert, update: the upsert itself (insert on first save, update on
-- every save after via onConflict: "user_id").
-- No delete: nothing in the app deletes a game_careers row at runtime.

grant select, insert, update on game_careers to service_role;