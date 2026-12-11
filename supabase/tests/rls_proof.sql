-- RLS and privilege proof script for Phase 2 (M2.4).
-- Intended to run on local/test Postgres after stub + migrations + catalog seed.

do $$
declare
  v_user_a uuid := '11111111-1111-1111-1111-111111111111';
  v_user_b uuid := '22222222-2222-2222-2222-222222222222';
  v_sub_a uuid := 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  v_sub_b uuid := 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
  v_cnt integer;
  v_failed boolean := false;
  v_rows integer;
  v_err text;
begin
  begin
    insert into auth.users (id, email)
    values
      (v_user_a, 'rls-user-a@example.test'),
      (v_user_b, 'rls-user-b@example.test')
    on conflict (id) do nothing;
  exception
    when undefined_table or insufficient_privilege then
      null;
  end;

  insert into public.profiles (id, full_name)
  values (v_user_a, 'User A'), (v_user_b, 'User B')
  on conflict (id) do update set full_name = excluded.full_name;

  insert into public.onboarding_intake (user_id, project_name, location, tier_at_onboarding)
  values
    (v_user_a, 'Project A', 'Abuja', 'starter'),
    (v_user_b, 'Project B', 'Lagos', 'starter')
  on conflict (user_id) do update set project_name = excluded.project_name;

  insert into public.subscriptions (
    id, user_id, suite_id, status, current_period_start, current_period_end, provider, provider_tx_ref
  )
  values
    (v_sub_a, v_user_a, 'eazybuild', 'active', now() - interval '1 day', now() + interval '30 days', 'paystack', 'rls-tx-a'),
    (v_sub_b, v_user_b, 'diaspora', 'active', now() - interval '1 day', now() + interval '30 days', 'flutterwave', 'rls-tx-b')
  on conflict (provider, provider_tx_ref) where provider_tx_ref is not null do nothing;

  -- Check 1: anon can read catalog (suites)
  perform set_config('role', 'anon', true);
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  select count(*) into v_cnt from public.suites;
  if v_cnt >= 3 then
    raise notice 'PASS: anon can read suites (% rows)', v_cnt;
  else
    raise notice 'FAIL: anon cannot read suites (% rows)', v_cnt;
    v_failed := true;
  end if;

  -- Check 2: anon cannot write catalog (suites)
  begin
    insert into public.suites (id, slug, name, code, price_naira_ex_vat, blurb, summary, sort_order)
    values ('hack_anon', 'hack-anon', 'Hack Anon', 'HACK', 100, 'x', 'x', 99);
    raise notice 'FAIL: anon unexpectedly inserted into suites';
    v_failed := true;
  exception
    when others then
      raise notice 'PASS: anon insert into suites blocked (%)', sqlerrm;
  end;

  -- Check 3: anon can insert contact_requests
  begin
    insert into public.contact_requests (name, email, phone, message, source)
    values ('Anon Lead', 'anon-lead@example.test', '+2348000000001', 'Hello', 'footer');
    raise notice 'PASS: anon insert into contact_requests succeeded';
  exception
    when others then
      raise notice 'FAIL: anon insert into contact_requests failed (%)', sqlerrm;
      v_failed := true;
  end;

  -- Check 4: anon cannot select contact_requests
  begin
    select count(*) into v_cnt from public.contact_requests;
    if v_cnt = 0 then
      raise notice 'PASS: anon select on contact_requests returns 0 rows';
    else
      raise notice 'FAIL: anon select on contact_requests returned % rows', v_cnt;
      v_failed := true;
    end if;
  exception
    when others then
      raise notice 'PASS: anon select on contact_requests blocked (%)', sqlerrm;
  end;

  -- Check 5: anon cannot call user_active_access or read my_active_access
  begin
    select count(*) into v_cnt from public.user_active_access(v_user_a);
    if v_cnt = 0 then
      raise notice 'PASS: anon user_active_access returns 0 rows';
    else
      raise notice 'FAIL: anon user_active_access returned % rows', v_cnt;
      v_failed := true;
    end if;
  exception
    when others then
      raise notice 'PASS: anon user_active_access blocked (%)', sqlerrm;
  end;

  begin
    select count(*) into v_cnt from public.my_active_access;
    if v_cnt = 0 then
      raise notice 'PASS: anon my_active_access returns 0 rows';
    else
      raise notice 'FAIL: anon my_active_access returned % rows', v_cnt;
      v_failed := true;
    end if;
  exception
    when others then
      raise notice 'PASS: anon my_active_access blocked (%)', sqlerrm;
  end;

  -- Check 6: authenticated user A cannot see user B's subscription
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', v_user_a::text, 'role', 'authenticated')::text, true);
  select count(*) into v_cnt from public.subscriptions where id = v_sub_b;
  if v_cnt = 0 then
    raise notice 'PASS: authenticated user A cannot see user B subscription';
  else
    raise notice 'FAIL: authenticated user A saw user B subscription (% rows)', v_cnt;
    v_failed := true;
  end if;

  -- Check 7: authenticated user A can see own subscription
  select count(*) into v_cnt from public.subscriptions where id = v_sub_a;
  if v_cnt = 1 then
    raise notice 'PASS: authenticated user A can see own subscription';
  else
    raise notice 'FAIL: authenticated user A could not see own subscription (% rows)', v_cnt;
    v_failed := true;
  end if;

  -- Check 8: authenticated user cannot insert, update, or delete subscriptions
  begin
    insert into public.subscriptions (
      user_id, suite_id, status, current_period_start, current_period_end, provider, provider_tx_ref
    )
    values (
      v_user_a, 'developers', 'active', now() - interval '1 day', now() + interval '30 days', 'comp', 'rls-tx-auth-hack'
    );
    raise notice 'FAIL: authenticated insert into subscriptions succeeded';
    v_failed := true;
  exception
    when others then
      raise notice 'PASS: authenticated insert into subscriptions blocked (%)', sqlerrm;
  end;

  begin
    update public.subscriptions set status = 'canceled' where id = v_sub_a;
    raise notice 'FAIL: authenticated update on own subscription succeeded';
    v_failed := true;
  exception
    when others then
      raise notice 'PASS: authenticated update on subscription blocked (%)', sqlerrm;
  end;

  begin
    delete from public.subscriptions where id = v_sub_a;
    raise notice 'FAIL: authenticated delete on own subscription succeeded';
    v_failed := true;
  exception
    when others then
      raise notice 'PASS: authenticated delete on subscription blocked (%)', sqlerrm;
  end;

  -- Check 9: authenticated cannot insert into usage_events
  begin
    insert into public.usage_events (user_id, event_type)
    values (v_user_a, 'manual_client_event');
    raise notice 'FAIL: authenticated insert into usage_events succeeded';
    v_failed := true;
  exception
    when others then
      raise notice 'PASS: authenticated insert into usage_events blocked (%)', sqlerrm;
  end;

  -- Check 10: user A cannot read or update user B's onboarding_intake
  select count(*) into v_cnt from public.onboarding_intake where user_id = v_user_b;
  if v_cnt = 0 then
    raise notice 'PASS: authenticated user A cannot read user B onboarding_intake';
  else
    raise notice 'FAIL: authenticated user A read user B onboarding_intake (% rows)', v_cnt;
    v_failed := true;
  end if;

  -- Under RLS an UPDATE on a row the caller cannot see does not raise; it affects 0 rows.
  -- So assert on the affected row count (and, below as service_role, that B's data is untouched).
  begin
    update public.onboarding_intake set project_name = 'Hijacked' where user_id = v_user_b;
    get diagnostics v_rows = row_count;
    if v_rows = 0 then
      raise notice 'PASS: authenticated user A update on user B onboarding_intake affected 0 rows';
    else
      raise notice 'FAIL: authenticated user A updated user B onboarding_intake (% rows)', v_rows;
      v_failed := true;
    end if;
  exception
    when others then
      raise notice 'PASS: authenticated user A update on user B onboarding_intake blocked (%)', sqlerrm;
  end;

  -- Check 11: service_role insert into subscriptions succeeds
  perform set_config('role', 'service_role', true);
  perform set_config('request.jwt.claims', json_build_object('role', 'service_role')::text, true);

  select count(*) into v_cnt from public.onboarding_intake
   where user_id = v_user_b and project_name = 'Project B';
  if v_cnt = 1 then
    raise notice 'PASS: user B onboarding_intake unchanged after user A update attempt';
  else
    raise notice 'FAIL: user B onboarding_intake was modified by user A';
    v_failed := true;
  end if;

  begin
    insert into public.subscriptions (
      id, user_id, suite_id, status, current_period_start, current_period_end, provider, provider_tx_ref
    )
    values (
      'cccccccc-cccc-cccc-cccc-cccccccccccc',
      v_user_b,
      'eazybuild',
      'active',
      now() - interval '1 day',
      now() + interval '30 days',
      'comp',
      'rls-tx-service-ok'
    )
    on conflict (provider, provider_tx_ref) where provider_tx_ref is not null do nothing;
    raise notice 'PASS: service_role insert into subscriptions succeeded';
  exception
    when others then
      v_err := sqlerrm;
      raise notice 'FAIL: service_role insert into subscriptions failed (%)', v_err;
      v_failed := true;
  end;

  -- Cleanup test rows as service_role
  delete from public.subscriptions where id in (v_sub_a, v_sub_b, 'cccccccc-cccc-cccc-cccc-cccccccccccc');
  delete from public.onboarding_intake where user_id in (v_user_a, v_user_b);
  delete from public.profiles where id in (v_user_a, v_user_b);
  perform set_config('role', 'postgres', true);

  if v_failed then
    raise exception 'rls_proof.sql failed one or more assertions';
  end if;
end
$$;
