-- supabase/migrations/20261011000002_user_devices.sql
--
-- One phone + one computer per account.
--
-- user_devices holds, for each (user, device class), the ONE auth session that
-- currently owns that slot. The proxy (src/lib/devices/ensureDeviceSlot.ts)
-- calls claim_device_slot() with the verified user id and the session id from
-- their JWT. If a different session held the slot, that session is deleted from
-- auth.sessions (its refresh tokens go with it via ON DELETE CASCADE), so the
-- older device is signed out on its next request. Newest sign-in wins.
--
-- device_class is decided by the proxy from request headers:
--   'mobile'  phones and tablets
--   'desktop' everything else
--
-- Only the service role can touch the table or call the function: the user id
-- is a parameter, so letting `authenticated` call it would let anyone evict
-- anyone. NOTE: the function deletes from auth.sessions, so it must be created
-- by a role that may (the migration role, normally `postgres`). Test it on a
-- staging project before production.

create table if not exists public.user_devices (
  user_id      uuid        not null references auth.users (id) on delete cascade,
  device_class text        not null check (device_class in ('mobile', 'desktop')),
  session_id   uuid        not null,
  user_agent   text,
  claimed_at   timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  primary key (user_id, device_class)
);

alter table public.user_devices enable row level security;
-- No policies on purpose: clients never read or write this table.
revoke all on public.user_devices from anon, authenticated;
grant select, insert, update, delete on public.user_devices to service_role;

create or replace function public.claim_device_slot(
  p_user       uuid,
  p_class      text,
  p_session    uuid,
  p_user_agent text default null
)
returns table (replaced boolean)
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_old     uuid;
  v_deleted integer;
begin
  if p_class not in ('mobile', 'desktop') then
    raise exception 'claim_device_slot: bad device class %', p_class;
  end if;

  -- Serialise concurrent claims for the same user + class (a page load fires
  -- several requests at once, all before the proxy has stamped its cookie).
  perform pg_advisory_xact_lock(hashtextextended(p_user::text || ':' || p_class, 0));

  select session_id into v_old
  from public.user_devices
  where user_id = p_user and device_class = p_class;

  if not found then
    insert into public.user_devices (user_id, device_class, session_id, user_agent)
    values (p_user, p_class, p_session, p_user_agent);
    return query select false;
    return;
  end if;

  if v_old = p_session then
    update public.user_devices
    set last_seen_at = now()
    where user_id = p_user and device_class = p_class;
    return query select false;
    return;
  end if;

  -- A different session owned the slot: this one takes over and the old one is revoked.
  update public.user_devices
  set session_id = p_session,
      user_agent = p_user_agent,
      claimed_at = now(),
      last_seen_at = now()
  where user_id = p_user and device_class = p_class;

  delete from auth.sessions where id = v_old and user_id = p_user;
  get diagnostics v_deleted = row_count;

  return query select v_deleted > 0;
end;
$$;

revoke all on function public.claim_device_slot(uuid, text, uuid, text) from public, anon, authenticated;
grant execute on function public.claim_device_slot(uuid, text, uuid, text) to service_role;
