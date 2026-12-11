-- Same gap as game_economy (20260730000001) and game_careers
-- (20260731000000), found by auditing every remaining route that uses
-- getServiceRoleSupabaseClient(): each table below only ever received a
-- grant for `authenticated`, never for `service_role`. Since RLS and the
-- underlying Postgres table-level GRANT are separate layers, and RLS is
-- never even evaluated for a role with no grant at all, every one of
-- these has been a 42501 ("permission denied for table ...") waiting to
-- happen the first time its route actually ran in production.
--
-- Privileges below are the union of what each table's service-role
-- routes actually call (select/insert/update/upsert/delete), same
-- reasoning as the two grants above -- not "grant everything" for its
-- own sake.

-- src/app/api/marketer/sign/route.ts
-- (no grant needed for storage.objects/marketer-letters -- service_role
-- already bypasses storage RLS and has table-level grants on
-- storage.objects platform-wide; see the bucket-creation migration's
-- comment. "marketer-letters" is a bucket id, not a relation, which is
-- why a grant naming it as a table fails with 42P01.)
grant insert, update on marketers to service_role;

-- src/app/api/marketer/interest/route.ts,
-- src/app/api/admin/marketer-invite/approve|reject/route.ts
grant select, insert, update on marketer_invite_requests to service_role;

-- src/app/api/marketer/invite/redeem|validate/route.ts,
-- src/app/api/admin/marketer-invite/approve/route.ts
grant select, insert, update on marketer_invites to service_role;

-- src/app/api/marketer/invite/redeem/route.ts (upsert),
-- src/app/api/account/delete/route.ts (delete)
grant select, insert, update, delete on profiles to service_role;

-- src/app/api/admin/grant-entitlement/route.ts,
-- src/app/api/account/delete/route.ts (delete),
-- src/app/api/webhooks/flutterwave|paystack/route.ts (upsert/update)
grant select, insert, update, delete on entitlements to service_role;

-- src/app/api/feedback/route.ts
grant select, insert, update on feedback to service_role;

-- src/app/api/student/verify/*/route.ts
grant select, insert, update on student_verifications to service_role;

-- src/app/api/webhooks/flutterwave|paystack/route.ts
grant select, insert, update on commissions to service_role;
grant select, insert, update on referrals to service_role;

-- src/lib/rate-limit.ts's checkRateLimit(), used by ~17 routes across the
-- app via the service-role client -- this one is the sneakiest of the
-- lot, since checkRateLimit fails OPEN on a DB error (by design, see its
-- header comment), so a missing grant here doesn't 500 anything. It
-- silently disables rate limiting everywhere, with no visible error to
-- notice it by.
grant select, insert on rate_limit_hits to service_role;