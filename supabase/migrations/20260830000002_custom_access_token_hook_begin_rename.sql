-- 20260830000002_custom_access_token_hook_begin_rename.sql
--
-- Companion to 20260830000001_entitlements_rename_began_to_begin.sql:
-- the rank-derivation CASE inside custom_access_token_hook (originally
-- created by 20260827000004_custom_access_token_hook_ranked_tiers.sql)
-- hardcodes tier ids and has no shared source of truth with
-- rankedTiers.ts, so it has to be updated by hand any time an id
-- changes there — this is that update for 'began' -> 'begin'.
--
-- 'began' is kept in the CASE (mapped to the same rank 1) purely as a
-- transition safety net: a session whose JWT hasn't refreshed yet may
-- still carry a claims payload derived from a moment before the previous
-- migration's UPDATE ran. Once all sessions have naturally refreshed,
-- that branch is dead code, same posture as the existing 'pro'/
-- 'enterprise' legacy branches below it.
--
-- Straight CREATE OR REPLACE, no other behavior changed — same guard,
-- same three claims (is_pro, tier, role), same grants.

create or replace function public.custom_access_token_hook(event jsonb)
returns jsonb
language plpgsql
stable
as $$
declare
  claims jsonb;
  target_user_id uuid;
  highest_tier text;
  highest_rank int;
  current_role text;
begin
  target_user_id := (event ->> 'user_id')::uuid;

  select tier, rank
  into highest_tier, highest_rank
  from (
    select
      e.tier,
      case e.tier
        when 'begin'              then 1
        when 'began'              then 1  -- pre-rename value, treated as begin-equivalent
        when 'homes_pro'          then 2
        when 'pro'                then 2  -- old 2-tier value, treated as Homes Pro-equivalent
        when 'waves_basic'        then 3
        when 'waves_team'         then 4
        when 'waves_enterprise'   then 5
        when 'enterprise'         then 5  -- old 2-tier value, treated as WaVES Enterprise-equivalent
        else 0
      end as rank
    from public.entitlements e
    where e.user_id = target_user_id
      and e.status = 'active'
      and (e.expires_at is null or e.expires_at > now())
  ) live_ranked
  order by rank desc
  limit 1;

  if highest_tier is null then
    highest_tier := 'starter';
    highest_rank := 0;
  end if;

  -- A row still carrying the pre-rename 'began' value resolves to rank 1
  -- above, but the claim itself should report the current id so
  -- downstream TS code (which only knows RankedTierId, not the retired
  -- 'began' string) never sees it.
  if highest_tier = 'began' then
    highest_tier := 'begin';
  end if;

  select p.role
  into current_role
  from public.profiles p
  where p.id = target_user_id;

  claims := event -> 'claims';

  if jsonb_typeof(claims -> 'app_metadata') is null then
    claims := jsonb_set(claims, '{app_metadata}', '{}');
  end if;

  claims := jsonb_set(
    claims,
    '{app_metadata, is_pro}',
    to_jsonb(highest_rank >= 1)
  );

  claims := jsonb_set(
    claims,
    '{app_metadata, tier}',
    to_jsonb(highest_tier)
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

-- Grants unchanged (CREATE OR REPLACE preserves them):
--   grant execute on function public.custom_access_token_hook(jsonb) to supabase_auth_admin;
--   revoke execute on function public.custom_access_token_hook(jsonb) from authenticated, anon, public;
--   grant select on public.entitlements to supabase_auth_admin;
--   grant select on public.profiles to supabase_auth_admin;
