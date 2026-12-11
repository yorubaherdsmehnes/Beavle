-- supabase/migrations/20260915000001_export_usage_gate_server_limit.sql
--
-- FIX: try_record_export(p_engine, p_limit) trusted p_limit as a plain
-- caller-supplied argument, even though the function is `security
-- definer`. Any authenticated user could call the RPC directly (devtools,
-- intercepted request) with an arbitrary p_limit and the function would
-- honor it -- the atomic check-and-increment logic was race-free, but it
-- was only ever race-free against whatever limit the client claimed, not
-- the limit the user's actual tier entitles them to. The row-level
-- locking never was the problem; the trust boundary was.
--
-- This migration makes the server the source of truth for the limit:
-- try_record_export and get_export_usage now derive it themselves from
-- the entitlements table (the one table clients cannot write to -- see
-- 20260713000000_entitlements.sql), mirroring the exact same rank model
-- TypeScript already uses (resolveRank() in entitlements.types.ts,
-- RANKED_TIERS in rankedTiers.ts, ENGINE_PAID_REQUIRED_RANK in
-- exportGate.ts). p_limit is no longer an input to either function.
--
-- Rank table is hardcoded here rather than read from pricing.json (that
-- file only exists at build time, on the client/server bundle, not in
-- Postgres) but the six ranks are stable identifiers, not prices, so this
-- is safe to duplicate. If a new ranked tier is ever added,
-- effective_export_rank() below must be updated in the same PR as
-- rankedTiers.ts -- same "don't ship the TS half alone" trap the
-- entitlements widen-tier-check migration called out.

-- Resolves a user's highest live (active, unexpired) entitlement to a
-- rank number. Mirrors resolveRank()/getHighestLiveTier() in
-- entitlements.types.ts exactly, including the legacy pro/enterprise
-- mapping (pro -> 1, enterprise -> 5) for rows written before the rank
-- restructure. Returns 0 ("starter"/free) if the user has no live row.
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
        when 'enterprise'         then 5
        when 'pro'                then 1
        when 'begin'              then 1
        when 'homes_pro'          then 2
        when 'waves_basic'        then 3
        when 'waves_team'         then 4
        when 'waves_enterprise'   then 5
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

-- Only this trust boundary needs definer privileges (entitlements has no
-- select policy for regular users at all -- see its migration -- so a
-- plain invoker function would just see zero rows for everyone).
revoke all on function effective_export_rank(uuid) from public;
grant execute on function effective_export_rank(uuid) to authenticated;

-- Engine's required rank for the "paid" export allowance. Must match
-- ENGINE_PAID_REQUIRED_RANK in src/lib/exports/exportGate.ts exactly --
-- that TS constant now exists purely for client-side display (e.g.
-- "upgrade to unlock 1000 exports/month" copy), not enforcement.
create or replace function export_limit_for(p_engine text, p_rank integer)
returns integer
language sql
immutable
as $$
  select case
    when p_engine = 'begin' and p_rank >= 1 then 1000
    when p_engine = 'homes' and p_rank >= 2 then 1000
    else 5
  end;
$$;

-- try_record_export: p_limit removed. The limit is now computed from
-- the caller's own entitlements, which they cannot forge (no client
-- write path onto that table -- see 20260713000000_entitlements.sql's
-- policy comment). Everything else (locking, insert-if-missing,
-- check-then-increment, return shape) is unchanged.
create or replace function try_record_export(p_engine text)
returns table(new_count integer, allowed boolean, effective_limit integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_period text := to_char(now(), 'YYYY-MM');
  v_uid uuid := auth.uid();
  v_count integer;
  v_limit integer;
begin
  if v_uid is null then
    raise exception 'try_record_export: no authenticated user';
  end if;

  v_limit := export_limit_for(p_engine, effective_export_rank(v_uid));

  insert into export_usage (user_id, engine, period, count)
  values (v_uid, p_engine, v_period, 0)
  on conflict (user_id, engine, period) do nothing;

  select count into v_count
  from export_usage
  where user_id = v_uid and engine = p_engine and period = v_period
  for update;

  if v_count >= v_limit then
    return query select v_count, false, v_limit;
    return;
  end if;

  update export_usage
  set count = count + 1, updated_at = now()
  where user_id = v_uid and engine = p_engine and period = v_period
  returning count into v_count;

  return query select v_count, true, v_limit;
end;
$$;

-- Old signature is gone; drop it explicitly so nothing can keep calling
-- the trusted-p_limit version during a rolling deploy.
drop function if exists try_record_export(text, integer);

grant execute on function try_record_export(text) to authenticated;

-- get_export_usage: same fix, same reasoning. Now returns the limit
-- alongside the count so the client doesn't need to (and can't be
-- trusted to) compute it independently for the "3/5 used" label.
-- CONSOLIDATION FIX: drop BEFORE create (return type changed); the original dropped it after, deleting the new function.
drop function if exists get_export_usage(text);

create or replace function get_export_usage(p_engine text)
returns table(current_count integer, effective_limit integer)
language sql
stable
security definer
set search_path = public
as $$
  select
    coalesce(
      (select count from export_usage
       where user_id = auth.uid()
         and engine = p_engine
         and period = to_char(now(), 'YYYY-MM')),
      0
    ),
    export_limit_for(p_engine, effective_export_rank(auth.uid()));
$$;

grant execute on function get_export_usage(text) to authenticated;
