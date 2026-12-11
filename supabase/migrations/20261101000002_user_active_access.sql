-- Active suite and module access resolver.
-- Decision 1: past_due is NOT active (fail closed).
-- Active = status = 'active' AND current_period_start <= now() AND (current_period_end is null OR current_period_end > now()).
-- Modules = union across active suites via suite_modules.
-- SECURITY DEFINER with search_path = public; returns only auth.uid()'s rows unless called by service_role.

create or replace function public.user_active_access(p_user uuid)
returns table (
  user_id       uuid,
  suite_id      text,
  suite_slug    text,
  suite_name    text,
  suite_code    text,
  module_id     text,
  module_slug   text,
  module_name   text,
  module_code   text,
  period_start  timestamptz,
  period_end    timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_caller uuid := auth.uid();
  v_role text := coalesce(auth.role(), '');
begin
  if p_user is null then
    return;
  end if;

  -- Fail closed if not service_role and either unauthenticated or requesting another user's data.
  if v_role <> 'service_role' and (v_caller is null or v_caller <> p_user) then
    return;
  end if;

  return query
  select distinct
    s.user_id,
    su.id as suite_id,
    su.slug as suite_slug,
    su.name as suite_name,
    su.code as suite_code,
    m.id as module_id,
    m.slug as module_slug,
    m.name as module_name,
    m.code as module_code,
    s.current_period_start as period_start,
    s.current_period_end as period_end
  from public.subscriptions s
  join public.suites su
    on su.id = s.suite_id
  join public.suite_modules sm
    on sm.suite_id = su.id
  join public.modules m
    on m.id = sm.module_id
  where s.user_id = p_user
    and s.status = 'active'
    and s.current_period_start <= now()
    and (s.current_period_end is null or s.current_period_end > now());
end;
$$;

create or replace view public.my_active_access as
select *
from public.user_active_access(auth.uid());

revoke all on function public.user_active_access(uuid) from public;
revoke execute on function public.user_active_access(uuid) from anon;
grant execute on function public.user_active_access(uuid) to authenticated, service_role;

revoke all on table public.my_active_access from public;
revoke select on table public.my_active_access from anon;
grant select on table public.my_active_access to authenticated, service_role;
