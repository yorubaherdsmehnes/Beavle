-- Rollback for 20261101000000_beavle_catalog_and_subscriptions.sql (NOT auto-applied).
-- Drops only columns added by THIS migration (onboarding_completed, preferred_suite);
-- preserves legacy profiles rows and pre-existing columns (including account_type).

drop table if exists public.subscriptions cascade;
drop table if exists public.suite_modules cascade;
drop table if exists public.suites cascade;
drop table if exists public.modules cascade;

drop trigger if exists trg_profiles_set_updated_at on public.profiles;
alter table public.profiles
  drop column if exists preferred_suite,
  drop column if exists onboarding_completed;
