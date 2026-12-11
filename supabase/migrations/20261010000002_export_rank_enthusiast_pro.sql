-- 20261010000002_export_rank_enthusiast_pro.sql
--
-- FIX: effective_export_rank (20260915000001) predates the Enthusiast/Pro
-- tiers. It mapped 'pro' -> 1 (old 2-tier model) and had no case for
-- 'enthusiast' (-> 0). After 20261010000000, a Pro subscriber therefore
-- ranked 1 and missed the HOMES paid allowance (needs rank 2), and an
-- Enthusiast ranked 0.
--
-- This mapping must match resolveRank / canonicalTierId in
-- src/lib/entitlements/entitlements.types.ts and the custom_access_token_hook
-- in 20261010000000_tiers_enthusiast_pro.sql.

create or replace function effective_export_rank(p_uid uuid)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    max(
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
      end
    ),
    0
  )
  from entitlements e
  where e.user_id = p_uid
    and e.status = 'active'
    and (e.expires_at is null or e.expires_at > now());
$$;

-- Privileges are preserved by CREATE OR REPLACE; restated for safety.
revoke all on function effective_export_rank(uuid) from public;
grant execute on function effective_export_rank(uuid) to authenticated;

-- BEGiN exports are no longer metered (hard gate via exportAccess.ts), so the
-- 'begin' engine branch is gone. HOMES keeps its monthly counter: Pro (rank 2)
-- and above get the paid allowance.
create or replace function export_limit_for(p_engine text, p_rank integer)
returns integer
language sql
immutable
as $$
  select case
    when p_engine = 'homes' and p_rank >= 2 then 1000
    else 5
  end;
$$;
