-- Item 24, Entitlement Tier Model.
--
-- Extends custom_access_token_hook (20260721000000) to also stamp
-- app_metadata.tier onto every JWT: 'free' | 'pro' | 'enterprise'.
--
-- This is a full CREATE OR REPLACE of the function, not a patch, Postgres
-- functions are replaced wholesale, and the existing is_pro/role logic is
-- reproduced unchanged below alongside the new tier logic so this one
-- migration is the complete, current definition of the function.
--
-- Tier derivation mirrors getHighestLiveTier() in
-- src/lib/entitlements/entitlements.types.ts: among this user's live rows
-- (status='active', not expired), enterprise beats pro beats none; no live
-- rows at all means 'free'. As with is_pro, if that TS logic ever changes,
-- this SQL must change with it by hand, there is no shared source of
-- truth between the two.
--
-- is_pro is left in place and unchanged (tier='pro' or tier='enterprise'
-- both still get is_pro=true) so every existing isPro-based check in the
-- app keeps working exactly as it does today, see Item 24's acceptance
-- criteria on this point.

create or replace function public.custom_access_token_hook(event jsonb)
returns jsonb
language plpgsql
stable
as $$
declare
  claims jsonb;
  target_user_id uuid;
  has_live_entitlement boolean;
  has_live_enterprise boolean;
  computed_tier text;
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

  -- Same live check, narrowed to tier = 'enterprise' rows.
  select exists (
    select 1
    from public.entitlements e
    where e.user_id = target_user_id
      and e.tier = 'enterprise'
      and e.status = 'active'
      and (e.expires_at is null or e.expires_at > now())
  )
  into has_live_enterprise;

  computed_tier := case
    when has_live_enterprise then 'enterprise'
    when has_live_entitlement then 'pro'
    else 'free'
  end;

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
    '{app_metadata, tier}',
    to_jsonb(computed_tier)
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

-- Grants are unchanged from the original migration (CREATE OR REPLACE
-- keeps existing grants on the function), but included here for anyone
-- diffing this file against the original in isolation:
--   grant execute on function public.custom_access_token_hook(jsonb) to supabase_auth_admin;
--   revoke execute on function public.custom_access_token_hook(jsonb) from authenticated, anon, public;
--   grant select on public.entitlements to supabase_auth_admin;
--   grant select on public.profiles to supabase_auth_admin;
-- No changes needed to any of the above for this migration.