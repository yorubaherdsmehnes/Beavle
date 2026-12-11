-- rate_limit_hits: backing table for all rate limiting and usage quotas
-- across both the app and marketing repos (checkRateLimit / checkUsageQuota
-- / recordUsage in src/lib/rate-limit.ts).
--
-- Every check is the same shape: count rows for a given `key` within a
-- time window, then insert a new row if under the limit. `key` encodes
-- both the identity being limited and what's being limited, e.g.:
--   "checkout:<user_id>"                 (per-user rate limit)
--   "contact:<ip>"                       (per-IP rate limit)
--   "engine:property-viability:daily"    (per-user daily quota)
--   "engine:property-viability:monthly"  (per-user monthly quota, Pro only)
--
-- This table is written and read exclusively by service-role clients
-- (app's server-side Supabase client, marketing's dedicated service-role
-- client in its rate-limit.ts). It is never queried directly from the
-- browser, so RLS locks it out entirely by default rather than trying to
-- write per-row policies for something that's really an internal counter.

create table if not exists rate_limit_hits (
  id          uuid primary key default gen_random_uuid(),
  key         text not null,
  created_at  timestamptz not null default now()
);

-- Every check queries "count rows for this key created after some
-- timestamp", this composite index is exactly that access pattern.
create index if not exists rate_limit_hits_key_created_at_idx
  on rate_limit_hits (key, created_at);

-- This table grows fast (a row per hit, across every rate-limited route)
-- and nothing ever needs a hit older than the longest window in use
-- (currently 30 days, for the Pro monthly engine quota). Without cleanup
-- it grows unbounded forever. Run this periodically (e.g. a daily
-- Supabase cron job / pg_cron) rather than on every request, since
-- cleanup isn't time-sensitive the way the rate checks themselves are:
--
--   select cron.schedule(
--     'rate_limit_hits_cleanup',
--     '0 3 * * *',  -- daily at 03:00
--     $$ delete from rate_limit_hits where created_at < now() - interval '31 days' $$
--   );
--
-- (Requires the pg_cron extension enabled on your project, Database →
-- Extensions in the dashboard. Not enabled by this migration since it's
-- an opt-in extension, not something every project needs.)

alter table rate_limit_hits enable row level security;

-- No select/insert/update/delete policy is defined for the authenticated
-- or anon roles, RLS denies anything without a matching policy, so this
-- table is effectively invisible to both. Only the service-role client
-- (which bypasses RLS entirely) can read or write it, matching the trust
-- boundary already used for entitlements writes.