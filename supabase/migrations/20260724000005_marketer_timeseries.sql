-- Marketer timeseries: the monthly breakdown behind the analytics
-- dashboard (Manifest 3). Same trust boundary as get_my_marketer_stats()
-- in the commissions migration, security-definer, scoped to auth.uid(),
-- and returns only aggregates. No signup count, no per-subscriber
-- detail, nothing joinable back to a person. A marketer never gets a
-- new way to see who they referred here, only a finer-grained view of
-- the same totals get_my_marketer_stats() already exposes.
--
-- One row per month, most recent 12 months, oldest first. Months with
-- zero activity are included (zero-filled), not skipped, so a client
-- chart never has to guess at gaps in the x-axis.

create or replace function get_my_marketer_timeseries()
returns table (
  month                 date,
  paid_conversions      bigint,
  commission_pending    numeric,
  commission_approved   numeric,
  commission_paid       numeric,
  plan_monthly_count    bigint,
  plan_yearly_count     bigint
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
    -- Zero-filled month buckets for the trailing 12 months, current
    -- month included, so an inactive month still renders as a real
    -- point on the chart instead of a gap.
    select date_trunc('month', now())::date - (n || ' months')::interval as month
    from generate_series(0, 11) as n
  )
  select
    months.month::date,
    coalesce(count(c.id) filter (where c.status in ('pending', 'approved', 'paid')), 0),
    coalesce(sum(c.amount) filter (where c.status = 'pending'), 0),
    coalesce(sum(c.amount) filter (where c.status = 'approved'), 0),
    coalesce(sum(c.amount) filter (where c.status = 'paid'), 0),
    coalesce(count(c.id) filter (where e.plan = 'monthly'), 0),
    coalesce(count(c.id) filter (where e.plan = 'yearly'), 0)
  from months
  cross join my_marketer m
  left join commissions c
    on c.marketer_id = m.id
    and date_trunc('month', c.created_at)::date = months.month
  left join entitlements e
    on e.id = c.entitlement_id
  group by months.month
  order by months.month asc
$$;

revoke all on function get_my_marketer_timeseries() from public;
grant execute on function get_my_marketer_timeseries() to authenticated;