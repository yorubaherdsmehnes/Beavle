-- Forward-only, idempotent Phase 2 catalog and subscriptions schema.
-- Latest pre-existing migration in SEED_eazybuild.md: 20261016000000_ad_placement_add_idraw_phases_and_3d_popup.sql.
-- Note on public.set_updated_at(): SEED_eazybuild.md lists game_careers_set_updated_at and
-- daily_tasks_set_updated_at, with no collision on public.set_updated_at().

-- 1. Extend existing profiles table (do not recreate or drop; preserve existing RLS policies).
-- Existing columns from 20260715000000_profiles.sql and 20260719000000_profiles_add_role.sql:
-- id, full_name, company, phone, avatar_url, created_at, updated_at, role.
-- Item 11: email is intentionally omitted here to avoid duplicating auth.users.email without a sync trigger.
-- account_type is already in legacy profiles and is NOT re-added here.
-- INFERRED from SEED_eazybuild.md:account/onboarding/profile flows for cross-subdomain Beavle onboarding state
alter table public.profiles
  add column if not exists onboarding_completed boolean not null default false,
  add column if not exists preferred_suite text;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_set_updated_at on public.profiles;
create trigger trg_profiles_set_updated_at
  before update on public.profiles
  for each row
  execute function public.set_updated_at();

-- 2. Suites catalog table (price stored as integer naira ex-VAT, CHECK >= 0).
create table if not exists public.suites (
  id                  text primary key,
  slug                text not null unique,
  name                text not null unique,
  code                text not null,
  price_naira_ex_vat  integer not null check (price_naira_ex_vat >= 0),
  blurb               text not null,
  summary             text not null,
  sort_order          integer not null default 0,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

drop trigger if exists trg_suites_set_updated_at on public.suites;
create trigger trg_suites_set_updated_at
  before update on public.suites
  for each row
  execute function public.set_updated_at();

-- 3. Modules catalog table.
create table if not exists public.modules (
  id          text primary key,
  slug        text not null unique,
  name        text not null unique,
  code        text not null,
  description text not null,
  plans_label text not null,
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

drop trigger if exists trg_modules_set_updated_at on public.modules;
create trigger trg_modules_set_updated_at
  before update on public.modules
  for each row
  execute function public.set_updated_at();

-- 4. Suite-to-module join table.
create table if not exists public.suite_modules (
  suite_id    text not null references public.suites (id) on delete cascade,
  module_id   text not null references public.modules (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (suite_id, module_id)
);

create index if not exists suite_modules_module_id_idx
  on public.suite_modules (module_id);

-- 5. Subscriptions table.
create table if not exists public.subscriptions (
  id                      uuid primary key default gen_random_uuid(),
  user_id                 uuid not null references auth.users (id) on delete cascade,
  suite_id                text not null references public.suites (id) on delete restrict,
  status                  text not null check (status in ('active', 'past_due', 'canceled', 'expired')),
  current_period_start    timestamptz not null,
  current_period_end      timestamptz,
  provider                text not null check (provider in ('paystack', 'flutterwave', 'comp')),
  provider_customer_ref   text,
  provider_subscription_ref text,
  provider_tx_ref         text,
  cancel_at_period_end    boolean not null default false,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now()
);

create index if not exists subscriptions_user_id_status_idx
  on public.subscriptions (user_id, status);

create unique index if not exists subscriptions_provider_tx_ref_unique_idx
  on public.subscriptions (provider, provider_tx_ref)
  where provider_tx_ref is not null;

drop trigger if exists trg_subscriptions_set_updated_at on public.subscriptions;
create trigger trg_subscriptions_set_updated_at
  before update on public.subscriptions
  for each row
  execute function public.set_updated_at();
