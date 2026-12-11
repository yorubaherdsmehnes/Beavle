-- 20260827000002_custom_access_token_hook_ranked_tiers.sql
--
-- ⚠️ DRAFT — DO NOT APPLY WITHOUT REVIEW ⚠️
--
-- I do not have the actual current body of custom_access_token_hook
-- (migration 20260722000001) in the files I was given — this repo's zip
-- contains no supabase/migrations directory at all. Everything below is
-- reconstructed from entitlements.types.ts's comments describing what
-- that function does (mirrors getHighestLiveTier() by hand, writes
-- app_metadata.is_pro / app_metadata.tier into the JWT), NOT read from
-- the function itself. Treat this as a starting draft to diff against
-- the real migration, not a drop-in replacement.
--
-- Manifest §7's exact words: "the ranked-tier model must be rewritten
-- in that SQL migration too, or the client computes ranks off a claim
-- that still only knows 2 tiers. This is the highest-risk 'looks done
-- in TS but isn't actually live' trap in the whole project." This file
-- is the response to that warning, not a substitute for actually
-- reading and testing the live function.
--
-- Intent, mirroring getHighestLiveTier()'s new rank-based logic
-- (entitlements.types.ts): among a user's live entitlement rows, find
-- the highest-RANK tier, write it (and a derived is_pro boolean, true
-- for any rank >= 1) into the JWT's app_metadata.

CREATE OR REPLACE FUNCTION custom_access_token_hook(event jsonb)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
  claims jsonb;
  highest_tier text;
  highest_rank int;
BEGIN
  claims := event->'claims';

  -- Rank table mirrors rankedTiers.ts's RANKED_TIERS exactly — if that
  -- array's ranks or tier ids ever change, this CASE must change with
  -- it by hand, same caveat entitlements.types.ts already documents for
  -- getHighestLiveTier().
  SELECT tier, rank INTO highest_tier, highest_rank
  FROM (
    SELECT
      tier,
      CASE tier
        WHEN 'new_engine'        THEN 1
        WHEN 'homes_pro'         THEN 2
        WHEN 'waves_basic'       THEN 3
        WHEN 'waves_team'        THEN 4
        WHEN 'waves_enterprise'  THEN 5
        ELSE 0
      END AS rank
    FROM entitlements
    WHERE user_id = (event->>'user_id')::uuid
      AND status = 'active'
      AND (expires_at IS NULL OR expires_at > now())
  ) live_ranked
  ORDER BY rank DESC
  LIMIT 1;

  IF highest_tier IS NULL THEN
    highest_tier := 'starter';
    highest_rank := 0;
  END IF;

  claims := jsonb_set(claims, '{app_metadata,tier}', to_jsonb(highest_tier));
  claims := jsonb_set(claims, '{app_metadata,is_pro}', to_jsonb(highest_rank >= 1));

  RETURN jsonb_set(event, '{claims}', claims);
END;
$$;
