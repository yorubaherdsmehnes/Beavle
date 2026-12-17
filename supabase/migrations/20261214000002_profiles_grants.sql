-- Explicit privileges for the account app's profile editing.
-- RLS (own-row policies on public.profiles) still decides WHICH rows; this only grants table access, so the
-- app does not depend on Supabase's default-privilege behaviour for the Data API.
grant select, insert, update on table public.profiles to authenticated;
grant select, insert, update, delete on table public.profiles to service_role;
