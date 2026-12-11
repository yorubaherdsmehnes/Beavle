-- 20260827000005_custom_access_token_hook_ranked_tiers.sql
--
-- Manifest §2/§7 Step 1 — Rank model core: JWT hook rewrite.
--
-- Replaces the old 3-value tier logic (free/pro/enterprise) with the
-- full 6-rank model from rankedTiers.ts. After this migration the JWT
-- app_metadata carries:
--
--   tier    : one of the 6 RankedTierIds ("starter".."waves_enterprise"),
--             or "starter" if the user has no live entitlement.
--   is_pro  : true if rank >= 1 (i.e. any paid tier), false otherwise.
--   role    : unchanged (profiles.role, used for the developer/realtor/other gate).
--
-- This is a full CREATE OR REPLACE — Postgres functions are replaced
-- wholesale, so the old 3-value logic is overwritten completely.
--
-- RANK TABLE: mirrors rankedTiers.ts's RANKED_TIERS exactly.
-- If that array's ids or ranks change, this CASE expression must change
-- with it by hand. There is no shared source of truth between TS and SQL.
--
-- LEGACY ROWS: the entitlements.tier CHECK constraint (widened by
-- 20260827000003) still allows "pro" and "enterprise" DB values for
-- existing rows. This hook maps them to their canonical rank so old
-- subscribers receive the correct access until a backfill migration
-- rewrites those rows to real RankedTierIds.

CREATE OR REPLACE FUNCTION public.custom_access_token_hook(event jsonb)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
  claims        jsonb;
  target_uid    uuid;
  highest_tier  text;
  highest_rank  int;
  current_role  text;
BEGIN
  target_uid := (event ->> 'user_id')::uuid;

  -- Find the live entitlement row with the highest rank.
  -- Legacy "pro"/"enterprise" values are mapped here too so existing
  -- subscribers resolve correctly before the backfill migration runs.
  SELECT tier, rank
  INTO   highest_tier, highest_rank
  FROM (
    SELECT
      tier,
      CASE tier
        WHEN 'new_engine'       THEN 1
        WHEN 'homes_pro'        THEN 2
        WHEN 'waves_basic'      THEN 3
        WHEN 'waves_team'       THEN 4
        WHEN 'waves_enterprise' THEN 5
        -- Legacy values — conservative rank mapping, matches resolveRank()
        -- in entitlements.types.ts. Delete once backfill is done.
        WHEN 'enterprise'       THEN 5
        WHEN 'pro'              THEN 1
        ELSE                         0
      END AS rank
    FROM   public.entitlements
    WHERE  user_id = target_uid
      AND  status  = 'active'
      AND  (expires_at IS NULL OR expires_at > now())
  ) live_ranked
  ORDER BY rank DESC
  LIMIT 1;

  -- No live row -> starter (free tier).
  IF highest_tier IS NULL THEN
    highest_tier := 'starter';
    highest_rank := 0;
  END IF;

  -- Normalize legacy "pro"/"enterprise" to canonical RankedTierId.
  IF highest_tier = 'enterprise' THEN
    highest_tier := 'waves_enterprise';
  ELSIF highest_tier = 'pro' THEN
    highest_tier := 'new_engine';
  END IF;

  SELECT p.role
  INTO   current_role
  FROM   public.profiles p
  WHERE  p.id = target_uid;

  claims := event -> 'claims';

  IF jsonb_typeof(claims -> 'app_metadata') IS NULL THEN
    claims := jsonb_set(claims, '{app_metadata}', '{}');
  END IF;

  claims := jsonb_set(claims, '{app_metadata,tier}',   to_jsonb(highest_tier));
  claims := jsonb_set(claims, '{app_metadata,is_pro}', to_jsonb(highest_rank >= 1));
  claims := jsonb_set(
    claims,
    '{app_metadata,role}',
    CASE WHEN current_role IS NULL THEN 'null'::jsonb ELSE to_jsonb(current_role) END
  );

  RETURN jsonb_set(event, '{claims}', claims);
END;
$$;

-- Grants are preserved by CREATE OR REPLACE. Listed here for auditability;
-- no GRANT/REVOKE statements needed if the previous migration already set them.
-- grant execute on function public.custom_access_token_hook(jsonb) to supabase_auth_admin;
-- revoke execute on function public.custom_access_token_hook(jsonb) from authenticated, anon, public;
-- grant select on public.entitlements to supabase_auth_admin;
-- grant select on public.profiles to supabase_auth_admin;
