# Wiring: how every app connects to the account app

One login, one database, one billing system. This page is the map. Last verified 2026-12-16 with typecheck, unit tests,
a local Postgres 16 migration run and production builds of the account app, the launcher and the six modules.
**Not verified:** anything that needs real Supabase, OAuth, Resend, Paystack or Flutterwave credentials.

## The pieces
| Piece | Where | Job |
|---|---|---|
| `@beavle/auth` | `packages/auth` | Session cookie (`beavle-session`), browser/server/admin Supabase clients, `updateSessionProxy`, `requireUser`, `safeReturnTo`, origin helpers (`appOrigin`, `loginUrl`, `plansUrl`), payment-crediting logic |
| `@beavle/access` | `packages/access` | `can()`, `requireModule(slug)`, `getAccess()`, `checkModule(slug)`, `getActiveModules()`. Reads the `my_active_access` view. Fails closed |
| `apps/account` | account.beavle.com | Sign up, log in, profile, plans, checkout, payment webhooks, account deletion. **The only app that handles money or uses the service-role key** |
| `apps/app` | app.beavle.com | Launcher: lists the modules the user has paid for |
| `apps/idraw` ... `apps/orbitos` | `<module>.beavle.com` | Each calls `requireModule("<slug>")` on its home page and has a `src/proxy.ts` |
| `apps/site` | www.beavle.com | Marketing site: Log in / Sign up links go to the account app |
| `apps/demo` | demo.beavle.com | Free tier, anonymous. Not wired to login (see "Deliberately not wired") |

## How a request flows
1. A visitor opens `idraw.beavle.com`. `src/proxy.ts` refreshes the shared cookie if a session exists.
2. The page calls `requireModule("idraw")`:
   - not signed in -> redirect to `account.beavle.com/login?return_to=https://idraw.beavle.com`
   - signed in, module not in an active subscription -> redirect to `account.beavle.com/plans?module=idraw`
   - access lookup fails -> `AccessCheckError` is thrown and the error page shows (never "allowed")
3. After login the account app validates `return_to` with `safeReturnTo` (Beavle origins only) and sends the user back.
4. Payment: the account app's webhook verifies the provider signature, re-checks the payment with the provider, then writes a
   `subscriptions` row with the service role. `user_active_access` then includes that suite's modules. No module ever writes billing data.

## How the login persists (one signup, every subdomain)
**Mode: a cookie, not a token you carry around.** Sign up or log in once on `account.beavle.com` and Supabase hands the browser a session.
It is stored in one cookie, `beavle-session`, and the cookie's `Domain` is `.beavle.com`, so the browser attaches it to a request to
account., app., idraw., estimos., loc8d., waves., siteos., orbitos. and demo. alike. Each app's server reads that cookie, asks Supabase who it is,
and asks `my_active_access` what they have paid for. There is no per-app signup: the user lives once in `auth.users`, and the `profiles` row
is created the first time they save their profile.

| Property | Value | Why |
|---|---|---|
| Cookie name | `beavle-session` (large sessions split into `beavle-session.0`, `.1`, ...) | one name everywhere |
| Domain | `.beavle.com` (production default, nothing to configure) | visible on every subdomain |
| Path / SameSite | `/` / `Lax` | sent on normal navigation between subdomains, not on cross-site POSTs |
| Secure | on in production | https only |
| HttpOnly | **off, on purpose** | the browser Supabase client must read the session to refresh it |
| Lifetime | persistent (about 400 days); the access token inside refreshes hourly | survives closing the browser |
| Written by | browser client (sign-in page), server client (OAuth callback, sign-out) and every app's `proxy.ts` (refresh) | all three call `sessionCookieOptions()` in `packages/auth/src/cookie.ts`, so they cannot disagree |
| Cleared by | sign-out on the account app (or the launcher's Sign out button, which posts to it) | clears it for every subdomain at once |

How the Domain is chosen (`cookieDomain()`): an explicit `NEXT_PUBLIC_COOKIE_DOMAIN` or `COOKIE_DOMAIN` wins; otherwise production uses `.beavle.com`;
Vercel **preview** deployments (`*.vercel.app`) use no Domain, because a browser rejects a cookie for a domain the page is not on; locally it is
`.<NEXT_PUBLIC_LOCAL_DOMAIN>` when that is set (see below), else no Domain.

Things that are **not** shared: `localStorage` (per origin), so the "same browser" sign-in nonce only helps on the account origin; and `*.vercel.app` previews.

## Guarding a page, route or action in a module
```tsx
// Server component page: redirects when signed out or not subscribed.
import { requireModule } from "@beavle/access/server";
const { user, modules } = await requireModule("estimos");

// Route handler / server action: no redirect, you decide the response.
import { checkModule } from "@beavle/access/server";
const { user, allowed } = await checkModule("estimos");
if (!user) return new Response("Unauthorized", { status: 401 });
if (!allowed) return new Response("Forbidden", { status: 403 });

// Finer-grained checks (cosmetic in the browser, authoritative on the server):
import { can } from "@beavle/access";
can({ id: user.id, modules }, "estimos.export");
```
Hiding a button is cosmetic. Always repeat the check on the server for the action itself.

## Environment variables
Use the **same Supabase project** in every app. Cookie settings default correctly in production.

| Variable | Apps | Notes |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | account, app, 6 modules | Same values everywhere |
| `NEXT_PUBLIC_COOKIE_DOMAIN` | optional | Override only. Production defaults to `.beavle.com`. Setting just this is enough: server code falls back to it |
| `COOKIE_DOMAIN` | optional | Server-side override of the same thing |
| `NEXT_PUBLIC_LOCAL_DOMAIN` | local only | Parent domain for local hosts, e.g. `beavle.test`. Drives `localHost()`, the return-URL allowlist, `allowedDevOrigins` and the cookie Domain together |
| `SUPABASE_SERVICE_ROLE_KEY` | account only | Never `NEXT_PUBLIC_`. Modules do not need it: access is read with the user's own session |
| `RESEND_API_KEY`, `AUTH_EMAIL_FROM`, `AUTH_EMAIL_FROM_NAME` | account only | Sender domain must be verified in Resend |
| `PAYSTACK_SECRET_KEY`, `FLUTTERWAVE_SECRET_KEY`, `FLUTTERWAVE_WEBHOOK_SECRET_HASH`, `CHECKOUT_ENABLED` | account only | Keep `CHECKOUT_ENABLED=false` until `apps/account/docs/PHASE_3_MANUAL_TESTS.md` passes |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | account only | Enables Google One Tap |
| `NEXT_PUBLIC_ACCOUNT_URL` | site (optional) | Only needed locally, e.g. `http://account.localhost:3001` |

Every app has an `apps/<name>/.env.example`. To set them all at once, copy `.env.beavle.example` to `.env.beavle`, fill it in and run `npm run setup:env`. `turbo.json` passes these through to tasks so `npm run dev` from the root sees them.

## Database
Apply `supabase/migrations/` in filename order. Three migrations are new with this wiring:
- `20261214000001_checkout_attempts.sql`: checkout records. Service role only, RLS on, no policies.
- `20261214000002_profiles_grants.sql`: explicit grants on `profiles` for the account page.
- `20261216000001_rate_limit_hits.sql`: the table already exists from `20260718000000`; this only adds explicit revoke/grant so only the service role can touch it.

Rollbacks are in `supabase/rollback/`. Checked on a local Postgres 16: all migrations apply, `checkout_attempts` and `rate_limit_hits` have RLS on and
grant access to `service_role` only.

## Supabase and provider settings
See `apps/account/docs/AUTH_SETTINGS.md` and `OAUTH_SETUP.md` for the exact redirect URLs and callbacks. In short: Site URL
`https://account.beavle.com`, redirect URL `https://account.beavle.com/auth/callback`, and each OAuth provider's console points at your
`https://<project-ref>.supabase.co/auth/v1/callback`. Paystack and Flutterwave webhooks point at the account app only.

## Local development
`npm install`, then `npm run dev` (all apps) or `npm run dev -w @beavle/account` (one).

**One login across all local apps needs a parent domain.** Checked in real Chromium: a cookie with `Domain=.localhost` (or `localhost`) is rejected, so
`account.localhost:3001` and `idraw.localhost:3004` can never share a login, while a cookie for `.beavle.test` is shared across all of them (ports do not matter).
So:
1. `npm run dev:shared-login` (optionally `-- yourdomain.test`). It writes `NEXT_PUBLIC_LOCAL_DOMAIN=beavle.test` into every `apps/*/.env.local` and prints the hosts-file lines.
2. Add those lines to your hosts file (`127.0.0.1 account.beavle.test`, `127.0.0.1 idraw.beavle.test`, ...).
3. Add `http://account.beavle.test:3001/auth/callback` to Supabase's redirect URLs.
4. Open `http://account.beavle.test:3001`. Sign in once, then open `http://idraw.beavle.test:3004`.

Without `NEXT_PUBLIC_LOCAL_DOMAIN` everything still runs on `*.localhost`, but each app has its own cookie jar (you log in per app). That is fine for working on one app.
Notes: on a plain-http custom domain `crypto.subtle` does not exist, so the sign-in nonce uses a built-in SHA-256 fallback (tested against Node's). Every app sets
`allowedDevOrigins` from the same variable, because Next's dev server otherwise refuses the custom host and the page never hydrates. Never test shared login on `vercel.app` previews.

## Tests
| Command | What it covers |
|---|---|
| `npm test` | Unit tests in every package. Auth: cookie rules, shared session across subdomains using the real Supabase SSR clients, sign-in links, payments, return_to attacks. Access: module guards (signed out, no plan, entitled, lookup failure), plan x module matrix, repo wiring contract (every app has its proxy and its own slug, only account has money, migrations lock down tables) |
| `npm run typecheck` | All workspaces. Only `apps/demo` has a known failure (listed below) |
| `npm run test:e2e` | **Real browser** (Chromium) and real Next dev servers for account, launcher, idraw and waves, against a mock Supabase. One sign-in, then: idraw and waves see the session, plans/login redirects are right, the cookie is `.beavle.test`/persistent, a browser restart keeps the login, sign-out clears it everywhere. Needs `npm i -D playwright && npx playwright install chromium` first (not a repo dependency) |

What the e2e uses a **mock** for: Supabase Auth and the `my_active_access` view, so it proves our cookie, redirect and guard behaviour, not Supabase itself. Still to check against your real project:
the email link flow end to end (Resend), each OAuth provider, a real Paystack/Flutterwave payment creating a subscription, and that `my_active_access` returns the paid modules.

## Deliberately not wired
- **`apps/demo`** is the anonymous free tier and has its own older sign-in plumbing (JWT `is_pro` claims, its own Supabase client and
  cookie). Moving it onto the shared login is a separate decision: it also depends on migrating legacy `entitlements` (`docs/DB_BRIDGE.md`).
- **Legacy `entitlements` -> `subscriptions`** backfill is not done. Customers who paid under the old system have no access in the new one until you decide how to map them.
- **Account deletion** still refuses (409) when the user has subscription or checkout rows. Decide the retention policy.
- **Module code** is still the skeleton from the monorepo. The guards are in place so real module code lands behind them.

## Known problems that existed before this wiring
- `apps/site`: its `catalog-drift.test.ts` fails because the site now sells three "solutions" that `packages/config` does not know about.
  Site: EazyBuild (iDRAW, EstimOS, SiteOS), JV Desk (EstimOS, LOC8d, WaVES), PD Viability (all six). Platform: EazyBuild Suite, Diaspora Suite
  (EstimOS, LOC8d, OrbitOS), Developers Suite (all six), with prices. Until you decide which is right and update `packages/config/src/definitions.ts`
  (which feeds the database seed, plans, and access), a customer could buy a plan the site names differently, with a different module set.
- `apps/demo`: one typecheck error in `src/app/siteos/setup/page.tsx` (line 209, `string | null`).
- `apps/demo` pins vitest ^4 while the rest use ^5, which crashes npm's resolver; the root `.npmrc` sets `legacy-peer-deps=true` as a workaround.
