-- ============================================================================
-- Comp grant by email — 1 month of full access (WaVES Enterprise tier),
-- as if the person were a paid subscriber. Creates the auth user if one
-- doesn't already exist for that email.
--
-- Mirrors src/app/api/admin/grant-entitlement/route.ts (source='comp',
-- plan='comp'), just written as SQL for the Supabase SQL Editor instead
-- of calling the route over HTTP.
-- ============================================================================

do $$
declare
  target_email   text := 'user@example.com';        -- <-- the email to comp
  granted_by_who text := 'you@yourcompany.com';      -- <-- your admin email, for the audit trail
  target_user_id uuid;
  user_existed   boolean := true;
begin
  -- 1. Check if this email already exists in auth.users.
  select id into target_user_id
  from auth.users
  where email = target_email;

  -- 2. If not, create a bare-bones auth user for them.
  --    IMPORTANT CAVEAT: inserting directly into auth.users bypasses
  --    Supabase Auth's normal signup flow. This user will exist and be
  --    comp-able, but they will NOT have a usable password yet — they
  --    can't log in until they either (a) use "forgot password" /
  --    magic link with this email, or (b) you invite them via
  --    Authentication > Users > Invite in the Supabase dashboard (or
  --    the admin.inviteUserByEmail API), which sends them a real
  --    sign-in link. Do that right after running this if the user is new.
  if target_user_id is null then
    user_existed := false;
    target_user_id := gen_random_uuid();

    insert into auth.users (
      instance_id,
      id,
      aud,
      role,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at,
      confirmation_token,
      recovery_token
    ) values (
      '00000000-0000-0000-0000-000000000000',
      target_user_id,
      'authenticated',
      'authenticated',
      target_email,
      crypt(gen_random_uuid()::text, gen_salt('bf')), -- random, unusable password placeholder
      now(),          -- treat as pre-confirmed since an admin is comp'ing them
      '{"provider":"email","providers":["email"]}',
      '{}',
      now(),
      now(),
      '',
      ''
    );

    -- Supabase also expects a matching auth.identities row for email/
    -- password sign-in and magic links to work correctly.
    insert into auth.identities (
      id,
      user_id,
      provider_id,
      identity_data,
      provider,
      created_at,
      updated_at
    ) values (
      gen_random_uuid(),
      target_user_id,
      target_user_id::text,
      jsonb_build_object('sub', target_user_id::text, 'email', target_email),
      'email',
      now(),
      now()
    );
  end if;

  -- 3. Insert the comp entitlement, expiring in 1 month.
  insert into entitlements (
    user_id,
    source,
    plan,
    tier,
    status,
    expires_at,
    granted_by
  ) values (
    target_user_id,
    'comp',
    'comp',
    'waves_enterprise',        -- top tier: unlocks WaVES + everything below it
    'active',
    now() + interval '1 month',
    granted_by_who
  );

  if user_existed then
    raise notice 'Existing user found — comp grant added for % (user_id: %), expires in 1 month.', target_email, target_user_id;
  else
    raise notice 'No existing user — created auth user AND comp grant for % (user_id: %), expires in 1 month. Remember to invite them so they can log in.', target_email, target_user_id;
  end if;
end $$;

-- ============================================================================
-- Optional: verify it worked
-- ============================================================================
-- select e.*, u.email
-- from entitlements e
-- join auth.users u on u.id = e.user_id
-- where u.email = 'user@example.com'
-- order by e.created_at desc;
