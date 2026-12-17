-- Intentionally does NOT drop public.rate_limit_hits: the table is owned by 20260718000000_rate_limit_hits.sql
-- (used by the other Beavle apps too). This only puts privileges back to what that migration left.
grant select, insert, update, delete on table public.rate_limit_hits to service_role;
