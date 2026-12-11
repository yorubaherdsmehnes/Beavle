-- Same gap as game_economy (20260730000001), game_careers
-- (20260731000000), and the batch in 20260731000001: the ads-system
-- migration (20260831000000_ads_system.sql) enabled RLS on all five new
-- tables but never granted service_role any privileges on them. RLS and
-- the underlying Postgres table-level GRANT are separate layers, and RLS
-- is never even evaluated for a role with no grant at all — every one of
-- these was a 42501 ("permission denied for table ...") waiting to
-- happen the first time its route ran in production. Confirmed live:
-- GET /api/ads/sim_ingame and /api/ads/homes_inapp both 500ing with
-- "permission denied for table ad_creatives".
--
-- Privileges below are the union of what each table's service-role
-- routes actually call (select/insert/update), derived by grepping every
-- getServiceRoleSupabaseClient() call site that touches these tables —
-- not "grant everything" for its own sake.

-- src/app/api/ads/[placement]/route.ts (select, live-serving read path),
-- src/app/api/ads/click/[id]/route.ts (select, click redirect),
-- src/app/api/admin/ads/creatives/route.ts (select/insert/update, admin CRUD)
grant select, insert, update on ad_creatives to service_role;

-- src/app/api/admin/ads/purchases/route.ts (select, admin "who's paid" table),
-- src/app/api/admin/ads/init-purchase/route.ts (insert, starts a Paystack purchase),
-- src/app/api/webhooks/paystack/route.ts (update, marks paid on webhook)
grant select, insert, update on ad_purchases to service_role;

-- src/app/api/ads/[placement]/route.ts (insert, impression logging),
-- src/app/api/ads/click/[id]/route.ts (insert, click logging),
-- src/app/api/admin/ads/creatives/route.ts (select, impression/click counts)
grant select, insert on ad_impressions to service_role;

-- src/app/api/admin/ads/init-purchase/route.ts (insert, creates the advertiser),
-- joined via `.select("*, advertisers(...)")` from ad_creatives/ad_purchases
-- in the two admin list routes above (select)
grant select, insert on advertisers to service_role;

-- src/app/api/admin/ads/creatives/route.ts (insert, PATCH/POST audit trail)
grant select, insert on admin_action_log to service_role;
