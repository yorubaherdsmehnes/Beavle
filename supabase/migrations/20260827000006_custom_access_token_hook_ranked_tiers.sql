-- 20260827000004_custom_access_token_hook_ranked_tiers.sql
--
-- Manifest §7 — the JWT claim rewrite the manifest calls "the highest-
-- risk 'looks done in TS but isn't actually live' trap in the whole
-- project."
--
-- CORRECTION: an earlier version of this migration was written WITHOUT
-- reading the actual prior function and claimed the repo had no
-- supabase/migrations directory at all. That claim was false — the real
-- prior function is migration 20260722000001_custom_access_token_hook_
-- add_tier.sql.sql, which was sitting in this same directory the whole
-- time. That earlier draft was reconstructed from comments in
-- entitlements.types.ts and, compared against the real function, was
-- missing two things it silently would have dropped from every future
-- JWT if applied as-is:
--   1. The app_metadata existence guard (jsonb_typeof(...) is null ->
--      jsonb_set to '{}') needed before writing into app_metadata on a
--      brand new session where it may not exist yet.
--   2. The app_metadata.role claim, derived from profiles.role — nothing
--      to do with tier/rank, but real, currently-shipped behavior that
--      the draft would have quietly removed if applied.
-- This version is a straight CREATE OR REPLACE of the real prior
-- function: same three claims (is_pro, tier, role), same guard, same
-- grants — only the tier/rank derivation logic is actually new.
--
-- Rank derivation mirrors getHighestLiveTier() in
-- src/lib/entitlements/entitlements.types.ts and RANKED_TIERS in
-- rankedTiers.ts: among a user's live entitlement rows (status='active',
-- not expired), take the highest-rank tier; no live rows -> 'starter'
-- (rank 0). is_pro is now "rank >= 1" (any paid tier), matching the old
-- semantics (was "any live entitlement") since starter/free never has a
-- live row.
--
-- ⚠️ VERIFY BEFORE APPLYING:
--   - Diff the CASE below against RANKED_TIERS in rankedTiers.ts by hand
--     — this SQL has no shared source of truth with that TS file and
--     must be updated manually if ranks/ids ever change there.
--   - This assumes entitlements.tier will contain the new rank ids
--     ('new_engine', 'homes_pro', etc.) once rows are written with them.
--     Until the app actually starts writing those values (checkout/
--     webhook routes, migration 20260827000003's widened CHECK), this
--     function's CASE branches for the new ids are unreachable and
--     every live user still resolves via the 'pro'/'enterprise' branches
--     below, which is intentional backward compatibility, not a bug.
--   - Run this against a staging DB and pull a real session JWT
--     afterwards to confirm app_metadata.tier reflects the new rank
--     ids and app_metadata.role is still present, before applying to
--     production.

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

  -- Rank table mirrors rankedTiers.ts's RANKED_TIERS exactly. 'pro' and
  -- 'enterprise' are kept here (mapped to their old effective ranks) for
  -- backward compatibility with any row not yet migrated to a new tier
  -- id — see 20260827000003's widening comment, no backfill has run yet.
  select tier, rank
  into highest_tier, highest_rank
  from (
    select
      e.tier,
      case e.tier
        when 'new_engine'        then 1
        when 'homes_pro'         then 2
        when 'pro'               then 2  -- old 2-tier value, treated as Homes Pro-equivalent
        when 'waves_basic'       then 3
        when 'waves_team'        then 4
        when 'waves_enterprise'  then 5
        when 'enterprise'        then 5  -- old 2-tier value, treated as WaVES Enterprise-equivalent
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

  select p.role
  into current_role
  from public.profiles p
  where p.id = target_user_id;

  claims := event -> 'claims';

  -- app_metadata may not exist yet on the incoming event for a brand new
  -- session — same guard the original function used before Supabase's
  -- own docs example, needed before jsonb_set can write into it.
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

-- Grants are unchanged from the original migration (CREATE OR REPLACE
-- keeps existing grants on the function), carried forward here for
-- anyone diffing this file in isolation — no changes needed:
--   grant execute on function public.custom_access_token_hook(jsonb) to supabase_auth_admin;
--   revoke execute on function public.custom_access_token_hook(jsonb) from authenticated, anon, public;
--   grant select on public.entitlements to supabase_auth_admin;
--   grant select on public.profiles to supabase_auth_admin;