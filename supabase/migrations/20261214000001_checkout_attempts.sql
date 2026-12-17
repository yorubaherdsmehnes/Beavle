-- Pending/completed checkout attempts. Written ONLY by the service role (account app).
create table if not exists public.checkout_attempts (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  user_id uuid not null references auth.users(id) on delete cascade,
  suite_id text not null references public.suites(id),
  provider text not null check (provider in ('paystack', 'flutterwave')),
  expected_amount_naira integer not null check (expected_amount_naira > 0),
  currency text not null default 'NGN' check (currency = 'NGN'),
  status text not null default 'pending' check (status in ('pending', 'completed', 'failed')),
  provider_tx_ref text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists checkout_attempts_user_id_idx
  on public.checkout_attempts (user_id);

alter table public.checkout_attempts enable row level security;

-- No policies for anon/authenticated: RLS denies them. Be explicit about privileges too.
revoke all on table public.checkout_attempts from anon, authenticated;
grant select, insert, update, delete on table public.checkout_attempts to service_role;
