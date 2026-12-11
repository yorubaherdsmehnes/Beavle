-- Marketers: who's allowed to refer subscribers, and at what rate.
-- Only ever created/edited by an admin (service-role), a marketer can
-- read their own row but can never set their own commission_rate,
-- status, or payout_details.

create table if not exists marketers (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references auth.users (id) on delete cascade,
  code              text not null unique,
  commission_rate   numeric not null default 0.40
                      check (commission_rate >= 0 and commission_rate <= 1),
  payout_details    jsonb,
  status            text not null default 'active'
                      check (status in ('active', 'suspended')),
  created_at        timestamptz not null default now()
);

-- One marketer identity per login.
create unique index if not exists marketers_user_id_unique_idx
  on marketers (user_id);

alter table marketers enable row level security;

-- A marketer can see their own row (code, rate, status), useful for
-- e.g. showing them their own referral link on their dashboard.
create policy "marketer can read own row"
  on marketers
  for select
  using (auth.uid() = user_id);

-- No insert/update/delete policy for authenticated or anon, on purpose.
-- Only the service-role key (an admin route you build later, same
-- shape as the comp-grant path for entitlements) can create marketers
-- or change commission_rate/status/payout_details.