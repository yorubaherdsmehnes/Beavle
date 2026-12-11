-- ============================================================================
-- Comp grant by email — gives a user full access (WaVES Enterprise tier)
-- as if they were a paid subscriber, with no expiry.
--
-- Mirrors exactly what src/app/api/admin/grant-entitlement/route.ts does
-- (source='comp', plan='comp'), just written directly as SQL instead of
-- calling the route over HTTP. Run this in the Supabase SQL Editor.
-- ============================================================================

-- 1. EDIT THESE TWO VALUES before running:
do $$
declare
  target_email   text := 'user@example.com';        -- <-- the email to comp
  granted_by_who text := 'you@yourcompany.com';      -- <-- your admin email, for the audit trail
  target_user_id uuid;
begin
  -- Look up the user's id from their email (auth.users is Supabase's
  -- built-in user table — this is the same id entitlements.user_id points to).
  select id into target_user_id
  from auth.users
  where email = target_email;

  if target_user_id is null then
    raise exception 'No auth.users row found for email: %', target_email;
  end if;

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
    'waves_enterprise',   -- top tier: unlocks WaVES + everything below it (Homes Pro, BEGiN, etc.)
    'active',
    null,                 -- null = never expires, standard for comp grants
    granted_by_who
  );

  raise notice 'Comp grant inserted for % (user_id: %)', target_email, target_user_id;
end $$;

-- ============================================================================
-- Optional: verify it worked
-- ============================================================================
-- select e.*, u.email
-- from entitlements e
-- join auth.users u on u.id = e.user_id
-- where u.email = 'user@example.com'
-- order by e.created_at desc;
