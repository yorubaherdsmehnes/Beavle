-- fx_rates: live-fetched cache of Naira exchange rates, replacing the
-- hardcoded RATES_FROM_NGN table that used to live in
-- src/domains/questt/lib/currency.ts.
--
-- One row per currency code. `rate_from_ngn` is "units of that currency
-- per 1 NGN" (same convention the old static table used, so the
-- conversion math in currency.ts didn't need to change). `fetched_at` is
-- when the value was last refreshed, used client-side to detect staleness
-- and show a "rates may be outdated" note in the currency selector.
--
-- Populated by POST /api/fx-rates/refresh (service-role client, upserts
-- from open.er-api.com), triggered on a schedule (Vercel Cron / GitHub
-- Actions, see that route for the header-secret check). Read by the
-- browser through the anon client, this table is public reference data,
-- not user data, so it's fine for anyone to read.

create table if not exists fx_rates (
  code           text primary key,
  rate_from_ngn  double precision not null,
  fetched_at     timestamptz not null default now()
);

alter table fx_rates enable row level security;

-- RLS policies alone aren't enough -- Postgres checks table-level GRANTs
-- first, then RLS on top of that. Without these grants every role
-- (including anon) gets "permission denied for table fx_rates" before
-- the policy below is ever evaluated.
grant select on fx_rates to anon, authenticated;
grant select, insert, update, delete on fx_rates to service_role;

-- Readable by anyone (anon + authenticated) -- this is just published FX
-- data, not sensitive. Only the service-role client (refresh route) can
-- write, so no insert/update/delete policy is defined for anon/authenticated.
-- CONSOLIDATION FIX: make re-runnable.
drop policy if exists "fx_rates_select_all" on fx_rates;
create policy "fx_rates_select_all"
  on fx_rates for select
  to anon, authenticated
  using (true);

-- Seed with the last hand-maintained snapshot so the app has *something*
-- to read before the first cron run completes. The refresh route will
-- overwrite these on its first successful fetch.
insert into fx_rates (code, rate_from_ngn, fetched_at) values
  ('USD', 1.0 / 1350, '2026-08-20T00:00:00Z'),
  ('EUR', 1.0 / 1575, '2026-08-20T00:00:00Z'),
  ('GBP', 1.0 / 1838, '2026-08-20T00:00:00Z')
on conflict (code) do nothing;