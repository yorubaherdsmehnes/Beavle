-- Rollback for 20261101000002_user_active_access.sql (NOT auto-applied).

drop view if exists public.my_active_access cascade;
drop function if exists public.user_active_access(uuid) cascade;
