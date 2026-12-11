-- Access matrix verification for public.user_active_access(uuid) and public.my_active_access (M2.3 / M2.4).
-- Cases: no plan, EazyBuild, Diaspora, Developers, two suites at once, expired, canceled, future-dated, past_due.

do $$
declare
  u_none       uuid := '10000000-0000-4000-8000-000000000001';
  u_eazybuild  uuid := '10000000-0000-4000-8000-000000000002';
  u_diaspora   uuid := '10000000-0000-4000-8000-000000000003';
  u_developers uuid := '10000000-0000-4000-8000-000000000004';
  u_two_suites uuid := '10000000-0000-4000-8000-000000000005';
  u_expired    uuid := '10000000-0000-4000-8000-000000000006';
  u_canceled   uuid := '10000000-0000-4000-8000-000000000007';
  u_future     uuid := '10000000-0000-4000-8000-000000000008';
  u_past_due   uuid := '10000000-0000-4000-8000-000000000009';

  v_modules text[];
  v_failed boolean := false;
begin
  begin
    insert into auth.users (id, email)
    values
      (u_none, 'am-none@example.test'),
      (u_eazybuild, 'am-eazybuild@example.test'),
      (u_diaspora, 'am-diaspora@example.test'),
      (u_developers, 'am-developers@example.test'),
      (u_two_suites, 'am-twosuites@example.test'),
      (u_expired, 'am-expired@example.test'),
      (u_canceled, 'am-canceled@example.test'),
      (u_future, 'am-future@example.test'),
      (u_past_due, 'am-pastdue@example.test')
    on conflict (id) do nothing;
  exception
    when undefined_table or insufficient_privilege then
      null;
  end;

  insert into public.subscriptions (
    user_id, suite_id, status, current_period_start, current_period_end, provider, provider_tx_ref
  )
  values
    (u_eazybuild, 'eazybuild', 'active', now() - interval '2 days', now() + interval '28 days', 'paystack', 'am-eb-1'),
    (u_diaspora, 'diaspora', 'active', now() - interval '2 days', now() + interval '28 days', 'paystack', 'am-di-1'),
    (u_developers, 'developers', 'active', now() - interval '2 days', now() + interval '28 days', 'flutterwave', 'am-dv-1'),
    (u_two_suites, 'eazybuild', 'active', now() - interval '2 days', now() + interval '28 days', 'paystack', 'am-two-1'),
    (u_two_suites, 'diaspora', 'active', now() - interval '2 days', now() + interval '28 days', 'flutterwave', 'am-two-2'),
    (u_expired, 'developers', 'active', now() - interval '30 days', now() - interval '1 day', 'paystack', 'am-exp-1'),
    (u_canceled, 'developers', 'canceled', now() - interval '2 days', now() + interval '28 days', 'paystack', 'am-can-1'),
    (u_future, 'developers', 'active', now() + interval '5 days', now() + interval '35 days', 'paystack', 'am-fut-1'),
    (u_past_due, 'developers', 'past_due', now() - interval '2 days', now() + interval '28 days', 'paystack', 'am-pd-1')
  on conflict (provider, provider_tx_ref) where provider_tx_ref is not null do nothing;

  perform set_config('role', 'service_role', true);
  perform set_config('request.jwt.claims', json_build_object('role', 'service_role')::text, true);

  -- 1. No plan
  select coalesce(array_agg(distinct module_id order by module_id), '{}')
    into v_modules from public.user_active_access(u_none);
  if v_modules = '{}'::text[] then
    raise notice 'PASS: no plan -> empty access';
  else
    raise notice 'FAIL: no plan expected {}, got %', v_modules;
    v_failed := true;
  end if;

  -- 2. EazyBuild
  select coalesce(array_agg(distinct module_id order by module_id), '{}')
    into v_modules from public.user_active_access(u_eazybuild);
  if v_modules = array['estimos', 'idraw', 'siteos'] then
    raise notice 'PASS: EazyBuild -> %', v_modules;
  else
    raise notice 'FAIL: EazyBuild got %', v_modules;
    v_failed := true;
  end if;

  -- 3. Diaspora
  select coalesce(array_agg(distinct module_id order by module_id), '{}')
    into v_modules from public.user_active_access(u_diaspora);
  if v_modules = array['estimos', 'loc8d', 'orbitos'] then
    raise notice 'PASS: Diaspora -> %', v_modules;
  else
    raise notice 'FAIL: Diaspora got %', v_modules;
    v_failed := true;
  end if;

  -- 4. Developers
  select coalesce(array_agg(distinct module_id order by module_id), '{}')
    into v_modules from public.user_active_access(u_developers);
  if v_modules = array['estimos', 'idraw', 'loc8d', 'orbitos', 'siteos', 'waves'] then
    raise notice 'PASS: Developers -> %', v_modules;
  else
    raise notice 'FAIL: Developers got %', v_modules;
    v_failed := true;
  end if;

  -- 5. Two suites at once
  select coalesce(array_agg(distinct module_id order by module_id), '{}')
    into v_modules from public.user_active_access(u_two_suites);
  if v_modules = array['estimos', 'idraw', 'loc8d', 'orbitos', 'siteos'] then
    raise notice 'PASS: Two suites union -> %', v_modules;
  else
    raise notice 'FAIL: Two suites union got %', v_modules;
    v_failed := true;
  end if;

  -- 6. Expired
  select coalesce(array_agg(distinct module_id order by module_id), '{}')
    into v_modules from public.user_active_access(u_expired);
  if v_modules = '{}'::text[] then
    raise notice 'PASS: expired -> empty access';
  else
    raise notice 'FAIL: expired got %', v_modules;
    v_failed := true;
  end if;

  -- 7. Canceled
  select coalesce(array_agg(distinct module_id order by module_id), '{}')
    into v_modules from public.user_active_access(u_canceled);
  if v_modules = '{}'::text[] then
    raise notice 'PASS: canceled -> empty access';
  else
    raise notice 'FAIL: canceled got %', v_modules;
    v_failed := true;
  end if;

  -- 8. Future-dated
  select coalesce(array_agg(distinct module_id order by module_id), '{}')
    into v_modules from public.user_active_access(u_future);
  if v_modules = '{}'::text[] then
    raise notice 'PASS: future-dated -> empty access';
  else
    raise notice 'FAIL: future-dated got %', v_modules;
    v_failed := true;
  end if;

  -- 9. past_due
  select coalesce(array_agg(distinct module_id order by module_id), '{}')
    into v_modules from public.user_active_access(u_past_due);
  if v_modules = '{}'::text[] then
    raise notice 'PASS: past_due -> empty access (fail closed)';
  else
    raise notice 'FAIL: past_due got %', v_modules;
    v_failed := true;
  end if;

  -- 10. authenticated caller cannot read another user's access via user_active_access
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', u_none::text, 'role', 'authenticated')::text, true);
  select coalesce(array_agg(distinct module_id order by module_id), '{}')
    into v_modules from public.user_active_access(u_developers);
  if v_modules = '{}'::text[] then
    raise notice 'PASS: authenticated caller blocked from reading another user access';
  else
    raise notice 'FAIL: authenticated caller leaked another user access: %', v_modules;
    v_failed := true;
  end if;

  -- 11. my_active_access view reflects auth.uid()
  perform set_config('request.jwt.claims', json_build_object('sub', u_eazybuild::text, 'role', 'authenticated')::text, true);
  select coalesce(array_agg(distinct module_id order by module_id), '{}')
    into v_modules from public.my_active_access;
  if v_modules = array['estimos', 'idraw', 'siteos'] then
    raise notice 'PASS: my_active_access view returns caller own active access';
  else
    raise notice 'FAIL: my_active_access view returned %', v_modules;
    v_failed := true;
  end if;

  perform set_config('role', 'postgres', true);
  delete from public.subscriptions
  where provider_tx_ref like 'am-%';

  if v_failed then
    raise exception 'access_matrix.sql failed one or more checks';
  end if;
end
$$;
