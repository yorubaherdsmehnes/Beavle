-- 20260726000006_game_careers_table.sql created RLS policies for
-- game_careers (select/insert/update, owner-only via auth.uid()) but never
-- issued the underlying table-level GRANT. In Postgres, RLS policies only
-- narrow what a role can see/touch within rows it already has a table
-- privilege for, they don't confer the privilege itself. Without this
-- grant, every gameStorageGet/gameStorageSet call from the client (which
-- runs as `authenticated`) hits 42501 permission denied before RLS is
-- even evaluated. game_leaderboard got its `grant select` at creation
-- time (20260726000008); this table was missed.
--
-- No delete grant, matching the deliberate absence of a delete policy —
-- gameStorageDelete only ever does an UPDATE ... SET column = null.

grant select, insert, update on game_careers to authenticated;
