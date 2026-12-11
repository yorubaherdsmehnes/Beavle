-- supabase/migrations/20260915000000_export_usage_gate.sql
--
-- Manifest: "no feature gating, only export gating" rework.
--
-- Replaces BEGiN's per-template rank gate (boqAccess.ts) and HOMES's
-- signup/paywall/capital gate (HomesEngine.tsx) with a single shared
-- mechanic: everything in both engines is free to explore, and the
-- only remaining gate is a monthly export counter, per user per engine.
--
-- One row per (user, engine, calendar month). `period` is stored as
-- 'YYYY-MM' text rather than a date, since we only ever compare it to
-- to_char(now(), 'YYYY-MM') and a text equality check is simpler than
-- a date-range query for this.
--
-- Free tier: 5 exports/month/engine. Paid (engine-specific rank
-- threshold, see exportGate.ts's ENGINE_PAID_REQUIRED_RANK): 1000/month.
-- The limit itself is NOT stored here -- it's a client-supplied argument
-- to try_record_export() below, computed from the user's live tier at
-- call time (src/lib/exports/exportGate.ts), so pricing changes never
-- require a migration.

create table if not exists export_usage (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users (id) on delete cascade,
  engine        text not null,
  period        text not null, -- 'YYYY-MM'
  count         integer not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (user_id, engine, period)
);

alter table export_usage enable row level security;

-- Users can read their own usage (for "3/5 exports used" UI messaging).
-- No insert/update policy for regular users -- all writes go through the
-- security-definer RPC below, which enforces the atomic check-and-increment
-- and can't be bypassed by a client crafting its own insert.
create policy "Users can view own export usage"
  on export_usage for select
  using (auth.uid() = user_id);

-- Atomically checks the caller's current count for (engine, this month)
-- against p_limit and increments only if under it, in one transaction --
-- prevents a race where two exports fired close together both read
-- "4/5" and both succeed, letting a user slip past the limit.
--
-- Returns a single row: (new_count, allowed). When allowed = false,
-- new_count is the count AT the limit (the export that was attempted did
-- NOT count), so the client can show "5/5 used" accurately.
create or replace function try_record_export(p_engine text, p_limit integer)
returns table(new_count integer, allowed boolean)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_period text := to_char(now(), 'YYYY-MM');
  v_uid uuid := auth.uid();
  v_count integer;
begin
  if v_uid is null then
    raise exception 'try_record_export: no authenticated user';
  end if;

  insert into export_usage (user_id, engine, period, count)
  values (v_uid, p_engine, v_period, 0)
  on conflict (user_id, engine, period) do nothing;

  -- Lock this user/engine/period's row for the duration of the
  -- transaction so a concurrent call from the same user blocks here
  -- instead of racing past the limit check below.
  select count into v_count
  from export_usage
  where user_id = v_uid and engine = p_engine and period = v_period
  for update;

  if v_count >= p_limit then
    return query select v_count, false;
    return;
  end if;

  update export_usage
  set count = count + 1, updated_at = now()
  where user_id = v_uid and engine = p_engine and period = v_period
  returning count into v_count;

  return query select v_count, true;
end;
$$;

grant execute on function try_record_export(text, integer) to authenticated;

-- Read-only helper mirroring try_record_export's period logic, for UI
-- that wants to show current usage WITHOUT consuming an export attempt
-- (e.g. an "X/5 used this month" label rendered before the user clicks
-- Export). Plain security-invoker function -- relies on the select RLS
-- policy above, no need for definer privileges since it only reads.
create or replace function get_export_usage(p_engine text)
returns integer
language sql
stable
as $$
  select coalesce(
    (select count from export_usage
     where user_id = auth.uid()
       and engine = p_engine
       and period = to_char(now(), 'YYYY-MM')),
    0
  );
$$;

grant execute on function get_export_usage(text) to authenticated;
