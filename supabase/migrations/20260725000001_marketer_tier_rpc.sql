-- Tier resolution: the only way a marketer learns their own tier.
-- Manifest 1, Item 1.2. Same trust boundary as get_my_marketer_stats()
-- / get_my_marketer_timeseries(), security-definer, scoped to
-- auth.uid(), returns only what this marketer is allowed to see about
-- themselves.
--
-- FLAG, commission_rate override behavior is unresolved (see Manifest
-- 1 blocking decision) and this migration should not be treated as
-- closing that question:
--
--   "tier rate applies unless admin rate is explicitly set higher"
--   is what's implemented below (effective_rate = greatest(tier_rate,
--   marketers.commission_rate)), BUT `marketers.commission_rate` is a
--   NOT NULL column with a default of 0.40 (20260724000000_marketers.sql)
--  , there is no "unset" state to distinguish "admin explicitly chose
--   0.40 for this marketer" from "nobody has touched this row since
--   creation." Right now those two cases are indistinguishable, so an
--   admin can't set an override *below* the tier rate (e.g. a
--   temporary rate cut), greatest() will always win with the tier.
--   If the real intent is "admin rate is a floor OR ceiling depending
--   on which is more favorable to the marketer" that's what's here.
--   If the real intent is "override always wins, tier is just a
--   fallback when no override exists," `commission_rate` needs to
--   become nullable first, that's a follow-up migration, not
--   attempted here. Confirm with product before this rate is used for
--   an actual payout calculation anywhere.

create or replace function get_my_marketer_tier()
returns table (
  tier_id               smallint,
  tier_name             text,
  tier_rate             numeric,
  effective_rate        numeric,
  next_tier_id          smallint,
  next_tier_name        text,
  next_tier_rate        numeric,
  conversions_to_next   int
)
language sql
stable
security definer
set search_path = public
as $$
  with my_marketer as (
    select id, commission_rate from marketers where user_id = auth.uid()
  ),
  my_stats as (
    select paid_conversions from get_my_marketer_stats()
  ),
  current_tier as (
    select t.*
    from marketer_tiers t, my_stats s
    where t.min_paid_conversions <= s.paid_conversions
    order by t.min_paid_conversions desc
    limit 1
  ),
  next_tier as (
    select t.*
    from marketer_tiers t, my_stats s
    where t.min_paid_conversions > s.paid_conversions
    order by t.min_paid_conversions asc
    limit 1
  )
  select
    current_tier.id,
    current_tier.name,
    current_tier.commission_rate,
    greatest(current_tier.commission_rate, my_marketer.commission_rate),
    next_tier.id,
    next_tier.name,
    next_tier.commission_rate,
    case
      when next_tier.id is null then null
      else next_tier.min_paid_conversions - my_stats.paid_conversions
    end
  from current_tier, my_marketer, my_stats
  left join next_tier on true
$$;

revoke all on function get_my_marketer_tier() from public;
grant execute on function get_my_marketer_tier() to authenticated;