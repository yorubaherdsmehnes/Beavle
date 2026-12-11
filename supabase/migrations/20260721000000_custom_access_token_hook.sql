-- Custom Access Token (JWT) Claims hook, embeds `is_pro` and `role`
-- directly into every JWT this project issues, so a single
-- supabase.auth.getUser() call on the client returns everything
-- AuthProvider/useEntitlement/useUserRole need, instead of those three
-- consumers each firing their own follow-up query against `entitlements`
-- and `profiles.role` after auth resolves.
--
-- "Live" entitlement definition mirrored here is intentionally identical
-- to src/lib/entitlements/entitlements.types.ts's isEntitlementLive():
--   status = 'active' AND (expires_at IS NULL OR expires_at > now())
-- If that TS logic ever changes, this function must change with it —
-- there is no single source of truth shared between SQL and TS for this,
-- so keep them in sync by hand.
--
-- IMPORTANT, this migration alone does NOT activate the hook. Supabase
-- only runs a Custom Access Token hook once it's explicitly wired up in:
--   Dashboard -> Authentication -> Hooks -> "Customize Access Token (JWT)
--   Claims hook" -> select `public.custom_access_token_hook`
-- (or, for self-hosted/CLI projects, the equivalent
--   [auth.hook.custom_access_token]
--   enabled = true
--   uri = "pg-functions://postgres/public/custom_access_token_hook"
-- block in supabase/config.toml.)
-- Until that step is done by hand, this function exists in the database
-- but is never invoked, and `is_pro`/`role` will NOT appear on any JWT.

create or replace function public.custom_access_token_hook(event jsonb)
returns jsonb
language plpgsql
stable
as $$
declare
  claims jsonb;
  target_user_id uuid;
  has_live_entitlement boolean;
  current_role text;
begin
  target_user_id := (event ->> 'user_id')::uuid;

  -- Same "live" check as isEntitlementLive() in
  -- src/lib/entitlements/entitlements.types.ts: any row for this user
  -- with status = 'active' and (no expiry, or expiry in the future).
  select exists (
    select 1
    from public.entitlements e
    where e.user_id = target_user_id
      and e.status = 'active'
      and (e.expires_at is null or e.expires_at > now())
  )
  into has_live_entitlement;

  select p.role
  into current_role
  from public.profiles p
  where p.id = target_user_id;

  claims := event -> 'claims';

  -- app_metadata may not exist yet on the incoming event for a brand new
  -- session, guard the same way Supabase's own docs example does before
  -- writing into it with jsonb_set.
  if jsonb_typeof(claims -> 'app_metadata') is null then
    claims := jsonb_set(claims, '{app_metadata}', '{}');
  end if;

  claims := jsonb_set(
    claims,
    '{app_metadata, is_pro}',
    to_jsonb(coalesce(has_live_entitlement, false))
  );

  claims := jsonb_set(
    claims,
    '{app_metadata, role}',
    case
      when current_role is null then 'null'::jsonb
      else to_jsonb(current_role)
    end
  );

  event := jsonb_set(event, '{claims}', claims);

  return event;
end;
$$;

-- Per Supabase's Auth Hooks requirements: the auth admin role needs
-- execute on the function, and no other role should be able to call it
-- directly (it reads across users by design, it must only ever run in
-- the context of GoTrue issuing a token for the current session's own
-- user, not be callable ad hoc via RPC by a signed-in user for someone
-- else's data).
grant execute on function public.custom_access_token_hook(jsonb)
  to supabase_auth_admin;

revoke execute on function public.custom_access_token_hook(jsonb)
  from authenticated, anon, public;

-- The function also needs to be able to read `entitlements` and
-- `profiles` regardless of the calling role's RLS policies (it runs as
-- supabase_auth_admin, which does not otherwise have table grants on
-- either table by default).
grant select on public.entitlements to supabase_auth_admin;
grant select on public.profiles to supabase_auth_admin;