-- supabase/migrations/2026071900000_profiles_add_role.sql
--
-- Item 8, Risk Engine Role Select + UX Overhaul.
--
-- Adds the account-level home for `role` (realtor / developer / neither)
-- that useUserHooks.ts persists to. Item 5's interim scaffolding kept this
-- in localStorage only, that survives a refresh but not a new login
-- session on another device, which Item 8's brief explicitly requires
-- ("persist... at the account or session-storage level"). profiles is
-- already 1:1 with auth.users with exactly the RLS shape this needs (own
-- row select/insert/update, see 20260715000000_profiles.sql), so this
-- reuses it rather than standing up a new table.

alter table profiles
  add column if not exists role text
    check (role in ('realtor', 'developer', 'neither'));

-- No default, and nullable, on purpose, null means "no role chosen yet",
-- the same meaning useUserRole()/canAccessEngine.ts already give a null
-- role client-side. A brand-new row (or a pre-Item-8 account) should read
-- as unset, not silently defaulted into one persona.

comment on column profiles.role is
  'Selected persona from the Risk engine role selector (Item 8). One of realtor/developer/neither, or null if not yet chosen. Read and written directly by the client under the existing profiles RLS policies, no service-role route needed, since a user may always set their own role.';