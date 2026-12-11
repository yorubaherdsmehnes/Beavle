-- Forward-only, idempotent scaffolding for tables referenced in SEED files
-- where no full CREATE migration was present in the source migration set.
-- Avatars storage bucket/policies are handled by legacy 20260715000001_avatars_storage.sql (item 9).

-- 1. contact_requests
-- INFERRED from SEED_homes-waves-app.md:src/app/api/contact/route.ts:105, SEED_homes-waves-app.md:src/shared/ContactModal.tsx:29, SEED_homes-waves-app.md:src/shared/PaymentUnavailableModal.tsx:7, SEED_eazybuild.md:20260930000000_contact_requests_email.sql
-- Unverified in SEED summaries alone: exact column nullability/types beyond phone, name, email, message, source, user_id, created_at.
create table if not exists public.contact_requests (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid references auth.users (id) on delete set null,
  phone       text,
  name        text,
  email       text,
  message     text,
  source      text,
  created_at  timestamptz not null default now()
);

alter table public.contact_requests enable row level security;

revoke all on table public.contact_requests from anon, authenticated;
grant insert on table public.contact_requests to anon, authenticated;
grant select, insert, update, delete, truncate on table public.contact_requests to service_role;

drop policy if exists "contact_requests_insert_anon_and_auth" on public.contact_requests;
create policy "contact_requests_insert_anon_and_auth"
  on public.contact_requests
  for insert
  to anon, authenticated
  with check (true);

-- 2. onboarding_intake
-- INFERRED from SEED_homes-waves-app.md:src/hooks/useUserHooks.ts:374 and SEED_eazybuild.md:src/hooks/useUserHooks.ts:375
-- Columns evidenced/inferred from upsert({ ..., onConflict: "user_id" }): user_id, project_name, location, tier_at_onboarding.
create table if not exists public.onboarding_intake (
  user_id             uuid primary key references auth.users (id) on delete cascade,
  project_name        text,
  location            text,
  tier_at_onboarding  text,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

drop trigger if exists trg_onboarding_intake_set_updated_at on public.onboarding_intake;
create trigger trg_onboarding_intake_set_updated_at
  before update on public.onboarding_intake
  for each row
  execute function public.set_updated_at();

alter table public.onboarding_intake enable row level security;

revoke all on table public.onboarding_intake from anon, authenticated;
grant select, insert, update on table public.onboarding_intake to authenticated;
grant select, insert, update, delete, truncate on table public.onboarding_intake to service_role;

drop policy if exists "onboarding_intake_select_own" on public.onboarding_intake;
create policy "onboarding_intake_select_own"
  on public.onboarding_intake
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "onboarding_intake_insert_own" on public.onboarding_intake;
create policy "onboarding_intake_insert_own"
  on public.onboarding_intake
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "onboarding_intake_update_own" on public.onboarding_intake;
create policy "onboarding_intake_update_own"
  on public.onboarding_intake
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 3. usage_events
-- INFERRED from SEED_homes-waves-app.md:src/app/api/payment-attempt/route.ts:9, SEED_homes-waves-app.md:src/lib/rate-limit.ts:93,119, SEED_eazybuild.md:src/lib/paymentAttempt.ts:10, SEED_eazybuild.md:src/lib/rate-limit.ts:94,120
-- Client writes are not permitted (service_role writes); metadata column omitted as unverified.
create table if not exists public.usage_events (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid references auth.users (id) on delete cascade,
  event_type  text not null,
  created_at  timestamptz not null default now()
);

create index if not exists usage_events_user_id_event_type_created_at_idx
  on public.usage_events (user_id, event_type, created_at desc);

alter table public.usage_events enable row level security;

revoke all on table public.usage_events from anon, authenticated;
grant select on table public.usage_events to authenticated;
grant select, insert, update, delete, truncate on table public.usage_events to service_role;

drop policy if exists "usage_events_select_own" on public.usage_events;
create policy "usage_events_select_own"
  on public.usage_events
  for select
  to authenticated
  using (user_id is not null and auth.uid() = user_id);
