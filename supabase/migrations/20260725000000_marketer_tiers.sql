-- Marketer tiers: the commission ladder a marketer climbs as their paid
-- conversions grow. This is Manifest 1, Item 1.1.
--
-- Deliberately public-read: the ladder is marketing copy shown to a
-- marketer to motivate them ("5 more conversions to Elite"), not
-- sensitive data, same posture as showing pricing tiers to a
-- subscriber. Only service-role can write, same pattern as
-- marketers.sql, no admin UI ships with this migration (see Manifest
-- 1 "Out of scope").
--
-- NOTE, placeholder thresholds/rates. Starter/Pro/Elite and their
-- min_paid_conversions + commission_rate below are stand-ins so the
-- rest of the tier system (RPC, hook, badge, gauge) has something to
-- build and test against. Do not treat these as final, swap for real
-- numbers from product before this ships to real marketers.

create table if not exists marketer_tiers (
  id                    smallint primary key,
  name                  text not null,
  min_paid_conversions  int not null check (min_paid_conversions >= 0),
  commission_rate       numeric not null
                          check (commission_rate >= 0 and commission_rate <= 1),
  sort_order            smallint not null
);

-- One tier per rung, and rungs must be climbable in a single, unambiguous
-- order, both the threshold and the display order are unique.
create unique index if not exists marketer_tiers_min_paid_conversions_unique_idx
  on marketer_tiers (min_paid_conversions);

create unique index if not exists marketer_tiers_sort_order_unique_idx
  on marketer_tiers (sort_order);

alter table marketer_tiers enable row level security;

-- Any authenticated user can read the full ladder, it's shown as
-- "here's what you're working toward," not just the marketer's current
-- rung. No anon policy: the ladder is only ever rendered inside the
-- authenticated marketer surfaces.
create policy "authenticated can read tier ladder"
  on marketer_tiers
  for select
  to authenticated
  using (true);

-- No insert/update/delete policy for authenticated or anon, on purpose.
-- Only the service-role key can add/edit/reorder tiers, same reasoning
-- as marketers.sql.

-- Placeholder seed, see file header. Re-run-safe via upsert so this
-- migration can be edited and replayed against a fresh db without
-- duplicate-key errors while thresholds are still being finalized.
insert into marketer_tiers (id, name, min_paid_conversions, commission_rate, sort_order)
values
  (1, 'Starter', 0, 0.40, 1),
  (2, 'Pro', 10, 0.45, 2),
  (3, 'Elite', 25, 0.50, 3)
on conflict (id) do update set
  name = excluded.name,
  min_paid_conversions = excluded.min_paid_conversions,
  commission_rate = excluded.commission_rate,
  sort_order = excluded.sort_order;