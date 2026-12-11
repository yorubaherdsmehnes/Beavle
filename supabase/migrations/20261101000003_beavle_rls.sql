-- Row-Level Security and explicit privilege hardening for Beavle catalog and subscriptions tables.

alter table public.suites enable row level security;
alter table public.modules enable row level security;
alter table public.suite_modules enable row level security;
alter table public.subscriptions enable row level security;

-- Explicitly revoke write privileges from anon and authenticated on catalog and subscriptions.
revoke insert, update, delete, truncate on table public.suites from anon, authenticated;
revoke insert, update, delete, truncate on table public.modules from anon, authenticated;
revoke insert, update, delete, truncate on table public.suite_modules from anon, authenticated;
revoke insert, update, delete, truncate on table public.subscriptions from anon, authenticated;

-- Ensure anon and authenticated can read public catalog tables.
grant select on table public.suites to anon, authenticated;
grant select on table public.modules to anon, authenticated;
grant select on table public.suite_modules to anon, authenticated;

-- Ensure authenticated can select own subscriptions (RLS enforces row ownership).
grant select on table public.subscriptions to authenticated;

-- Full privileges for service_role on catalog and subscriptions.
grant select, insert, update, delete, truncate on table public.suites to service_role;
grant select, insert, update, delete, truncate on table public.modules to service_role;
grant select, insert, update, delete, truncate on table public.suite_modules to service_role;
grant select, insert, update, delete, truncate on table public.subscriptions to service_role;

-- Catalog read policies for anon and authenticated.
drop policy if exists "suites_select_public" on public.suites;
create policy "suites_select_public"
  on public.suites
  for select
  to anon, authenticated
  using (true);

drop policy if exists "modules_select_public" on public.modules;
create policy "modules_select_public"
  on public.modules
  for select
  to anon, authenticated
  using (true);

drop policy if exists "suite_modules_select_public" on public.suite_modules;
create policy "suite_modules_select_public"
  on public.suite_modules
  for select
  to anon, authenticated
  using (true);

-- Subscriptions read policy for authenticated users on their own rows only (no insert/update/delete policies).
drop policy if exists "subscriptions_select_own" on public.subscriptions;
create policy "subscriptions_select_own"
  on public.subscriptions
  for select
  to authenticated
  using (auth.uid() = user_id);
