# Phase 3 Report (apps/account + packages/auth)

## End-to-end test (71 checks, all passing)
Run against: real Postgres 16 with all 120 migrations, real PostgREST (real RLS + JWT), the real production build of apps/account,
a mock Supabase Auth, and mock Paystack/Flutterwave servers. Covered: session guards, return_to, checkout init (amounts in kobo/naira,
client-supplied price/user ignored, unverified email, disabled flag), Paystack + Flutterwave webhooks (signatures, unpaid, underpaid,
wrong currency, unknown reference), crediting, 30-day periods, renewal stacking, idempotency incl. 5 concurrent deliveries,
foreign transaction_id rejection, row-level security (users cannot self-grant, read checkout_attempts, or write others' profiles),
proxy token refresh with the shared cookie (Domain=.beavle.com, Path=/, SameSite=lax, Secure), sign-out, account deletion + cascade.
The mocks follow documented provider behaviour; they are not the real services.

## Verified locally
typecheck (all 17 workspaces), eslint (account + auth), vitest (auth 47, account 5, config 11), `next build` (account),
`db:seed:check`, `db:lint:ownership`, `db:verify:phase2` on Postgres 16, `checkout_attempts` migration + rollback on Postgres 16,
smoke test of the production build (pages, auth guards, webhook 401s, return_to redirects).

## Bugs found in the first draft and fixed
Unparseable regex; array-as-object misuse in return_to and the plans page; wrong import package for suite slugs; cookie option typing;
`server-only` leaking into client bundles; upsert on a partial unique index (fails with Postgres 42P10, reproduced); missing grants;
rollback naming; missing explicit grants on profiles (migration 20261214000002); legacy `twitter` provider instead of `x`; signup name not shown; Flutterwave tx_ref check too lenient;
provider fetches without timeout/error handling; checkout not requiring a verified email.

## Not verified (needs your keys)
Real Supabase Auth behaviour (OAuth with Google/X/LinkedIn, confirmation emails, PKCE in a real browser), real browser rendering, a real Paystack/Flutterwave test payment and webhook delivery.
Follow docs/PHASE_3_MANUAL_TESTS.md. Keep CHECKOUT_ENABLED=false in production until it passes.

## Env vars (apps/account)
NEXT_PUBLIC_APP_SLUG, NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, COOKIE_DOMAIN,
NEXT_PUBLIC_COOKIE_DOMAIN, PAYSTACK_SECRET_KEY, FLUTTERWAVE_SECRET_KEY, FLUTTERWAVE_WEBHOOK_SECRET_HASH, CHECKOUT_ENABLED.
Use Flutterwave v3 API keys (v4 uses a different auth flow and webhook header).

## Open product decisions
- Existing users on the legacy `entitlements` table are not migrated (see docs/DB_BRIDGE.md).
- Account deletion cascades to subscriptions; decide whether payment records must be retained for accounting.
- Billing is one-time 30-day purchases (no auto-renew) in v1.

## Outside apps/account
No payment code. Nested zips: beavle.zip, apps/estimos/estimos.zip, apps/app/app.beavle.zip, apps/account/account.beavle.zip, apps/demo/demo.beavle.zip (not touched). DELETE_THESE.txt lists 5 font files (not touched).
Pre-existing failing test: apps/site catalog-drift (site copy vs packages/config names).
