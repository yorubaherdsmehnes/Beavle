-- 20261010000000_tiers_enthusiast_pro.sql
--
-- iDRAW + BEGiN bundle tiers. Rank 1 "begin" becomes "enthusiast" and
-- rank 2 "homes_pro" becomes "pro". "pro" was already an accepted value
-- (old 2-tier model); it now means the new Pro (rank 2), which matches how
-- custom_access_token_hook already ranked it.
-- Same widen / migrate / narrow shape as 20260830000001 (began -> begin).

-- 1. Widen: accept the new ids alongside every existing one.
ALTER TABLE entitlements
  DROP CONSTRAINT IF EXISTS entitlements_tier_check;

ALTER TABLE entitlements
  ADD CONSTRAINT entitlements_tier_check
  CHECK (tier IN ('pro', 'enterprise', 'enthusiast', 'begin', 'homes_pro', 'waves_basic', 'waves_team', 'waves_enterprise'));

-- 2. Backfill: existing subscribers keep access at their new equivalent.
UPDATE entitlements SET tier = 'enthusiast' WHERE tier = 'begin';
UPDATE entitlements SET tier = 'pro'        WHERE tier = 'homes_pro';

-- 3. Narrow: 'begin' and 'homes_pro' STAY accepted as legacy DB values so
--    an in-flight webhook or an old admin tool cannot be rejected mid-deploy.
--    The app maps them (canonicalTierId) and the JWT hook maps them below.
--    (Constraint left as widened in step 1 on purpose.)

-- 4. JWT hook: rank derivation + canonical claim id.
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
        when 'enthusiast'         then 1
        when 'begin'              then 1  -- legacy, treated as enthusiast
        when 'began'              then 1  -- older legacy, treated as enthusiast
        when 'pro'                then 2
        when 'homes_pro'          then 2  -- legacy, treated as pro
        when 'waves_basic'        then 3
        when 'waves_team'         then 4
        when 'waves_enterprise'   then 5
        when 'enterprise'         then 5  -- old 2-tier value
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

  -- Claims always carry the current id, never a legacy string.
  if highest_tier in ('begin', 'began') then
    highest_tier := 'enthusiast';
  elsif highest_tier = 'homes_pro' then
    highest_tier := 'pro';
  elsif highest_tier = 'enterprise' then
    highest_tier := 'waves_enterprise';
  end if;

  select p.role
  into current_role
  from public.profiles p
  where p.id = target_user_id;

  claims := event -> 'claims';

  if jsonb_typeof(claims -> 'app_metadata') is null then
    claims := jsonb_set(claims, '{app_metadata}', '{}');
  end if;

  claims := jsonb_set(claims, '{app_metadata, is_pro}', to_jsonb(highest_rank >= 1));
  claims := jsonb_set(claims, '{app_metadata, tier}', to_jsonb(highest_tier));
  claims := jsonb_set(
    claims,
    '{app_metadata, role}',
    case when current_role is null then 'null'::jsonb else to_jsonb(current_role) end
  );

  event := jsonb_set(event, '{claims}', claims);
  return event;
end;
$$;

-- Grants unchanged (CREATE OR REPLACE preserves them).
