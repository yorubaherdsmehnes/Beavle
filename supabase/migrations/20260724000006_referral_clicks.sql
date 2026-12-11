-- Referral clicks: top-of-funnel tracking for ?ref=<code> visits, written
-- by proxy.ts the moment the waves_ref cookie is set on a first visit.
-- This is intentionally a raw event log, not a signup-count workaround —
-- it never records who clicked, only that a click happened for a given
-- marketer code. Same opacity as referrals/commissions: no select policy
-- for authenticated/anon at all, service-role only (proxy.ts writes via
-- the service-role client; marketers only ever read the aggregate below).
--
-- Dedup happens upstream in proxy.ts (a short-lived per-day cookie set
-- alongside waves_ref), not here, this table can still contain more
-- than one row per visitor per day if that cookie is cleared, and that's
-- an accepted tradeoff for v1 rather than a bug. No user-agent filtering
-- either; link-preview/bot noise from shared URLs is a known limitation,
-- revisit later if the numbers look off.

create table if not exists referral_clicks (
  id           uuid primary key default gen_random_uuid(),
  marketer_id  uuid not null references marketers (id) on delete cascade,
  code         text not null,
  created_at   timestamptz not null default now()
);

create index if not exists referral_clicks_marketer_id_idx
  on referral_clicks (marketer_id);

alter table referral_clicks enable row level security;

-- No policies at all for authenticated/anon, select, insert, update,
-- delete are all denied by default once RLS is on and no policy
-- matches. Only the service-role key (proxy.ts) can write this table.

-- The only way a marketer ever learns about clicks: an aggregate,
-- security-definer function bucketed by month, same shape and same
-- trust boundary as get_my_marketer_timeseries(). Zero-filled for the
-- same reason, an inactive month should render as a real zero point,
-- not a missing one.
create or replace function get_my_marketer_clicks()
returns table (
  month   date,
  clicks  bigint
)
language sql
stable
security definer
set search_path = public
as $$
  with my_marketer as (
    select id from marketers where user_id = auth.uid()
  ),
  months as (
    select date_trunc('month', now())::date - (n || ' months')::interval as month
    from generate_series(0, 11) as n
  )
  select
    months.month::date,
    coalesce(count(rc.id), 0)
  from months
  cross join my_marketer m
  left join referral_clicks rc
    on rc.marketer_id = m.id
    and date_trunc('month', rc.created_at)::date = months.month
  group by months.month
  order by months.month asc
$$;

revoke all on function get_my_marketer_clicks() from public;
grant execute on function get_my_marketer_clicks() to authenticated;