-- Rollback for 20261101000003_beavle_rls.sql (NOT auto-applied).

drop policy if exists "subscriptions_select_own" on public.subscriptions;
drop policy if exists "suite_modules_select_public" on public.suite_modules;
drop policy if exists "modules_select_public" on public.modules;
drop policy if exists "suites_select_public" on public.suites;

alter table public.subscriptions disable row level security;
alter table public.suite_modules disable row level security;
alter table public.modules disable row level security;
alter table public.suites disable row level security;
