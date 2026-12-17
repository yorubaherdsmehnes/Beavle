-- NOTE (monorepo): 20260718000000_rate_limit_hits.sql already creates this table with the same columns and enables RLS.
-- On a database that has it, the create/index statements below do nothing and this migration only adds the explicit
-- revoke/grant at the end. On a fresh account-only database it creates the table.
--
-- rate_limit_hits: backing table for src/lib/rate-limit.ts (used by the email sign-in route so
-- one address or one IP cannot be used to mail-bomb people or burn the email quota).
--
-- Written and read only by the service-role client, so RLS is enabled with no policies:
-- anon and authenticated users cannot see or touch it.
--
-- Housekeeping (optional, needs the pg_cron extension): rows older than the longest window are useless.
--   select cron.schedule('rate_limit_hits_cleanup', '0 3 * * *',
--     $$ delete from public.rate_limit_hits where created_at < now() - interval '2 days' $$);

create table if not exists public.rate_limit_hits (
  id          uuid primary key default gen_random_uuid(),
  key         text not null,
  created_at  timestamptz not null default now()
);

create index if not exists rate_limit_hits_key_created_at_idx
  on public.rate_limit_hits (key, created_at);

alter table public.rate_limit_hits enable row level security;

revoke all on table public.rate_limit_hits from anon, authenticated;
grant select, insert, delete on table public.rate_limit_hits to service_role;
