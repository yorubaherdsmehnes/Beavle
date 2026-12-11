-- Entitlements: the single trusted source of truth for "is this user PRO".
--
-- Two paths write rows here, both server-side only:
--   1. Flutterwave webhook (source = 'flutterwave') after verifying a
--      charge.completed event against Flutterwave's API with the secret key.
--   2. A comp grant (source = 'comp'), an admin manually unlocking a user,
--      e.g. from a contact_requests follow-up.
--
-- A user is "PRO" if they have any row where status = 'active' and
-- (expires_at is null or expires_at > now()). That's the whole check.

create table if not exists entitlements (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  source      text not null check (source in ('flutterwave', 'comp')),
  plan        text not null check (plan in ('monthly', 'yearly', 'comp')),
  status      text not null default 'active' check (status in ('active', 'canceled', 'expired')),
  expires_at  timestamptz,          -- null = never expires (comp grants may use this)
  granted_by  text,                 -- admin email/identifier, for comp grants, audit trail
  tx_ref      text,                 -- Flutterwave transaction ref, for paid grants
  created_at  timestamptz not null default now()
);

-- One active row per user is all we need to query; an index keeps the
-- "does this user have an active entitlement" lookup cheap.
create index if not exists entitlements_user_id_status_idx
  on entitlements (user_id, status);

-- tx_ref should never be applied twice (webhook retries, replay attempts).
create unique index if not exists entitlements_tx_ref_unique_idx
  on entitlements (tx_ref)
  where tx_ref is not null;

alter table entitlements enable row level security;

-- Users may only ever read their own entitlement rows.
create policy "Users can read own entitlements"
  on entitlements
  for select
  using (auth.uid() = user_id);

-- No insert/update/delete policy is defined for the authenticated or anon
-- roles on purpose. That means ordinary clients, including a logged-in
-- user hitting this table directly, cannot write to it at all, by default
-- (RLS denies anything without a matching policy). Only the service-role
-- key (used exclusively by the Flutterwave webhook route and any future
-- admin/comp-grant route, both server-side) bypasses RLS and can write.
-- This is the property the old window.storage-based gate never had: the
-- client can prove it's PRO by what the server already knows, never by
-- self-reporting.