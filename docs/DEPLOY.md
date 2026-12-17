# Deploy

**Status: written from Vercel's documented behaviour; not yet tried on a real Vercel account.** Check each step once and correct this file.

## Vercel: one project per app, all pointing at this repo
Create 10 projects ("Add New Project" > the same Git repo each time). For each:

| Package | Root Directory | Domain | Ignored Build Step |
|---|---|---|---|
| `@beavle/site` | `apps/site` | www.beavle.com | `npx turbo-ignore @beavle/site` |
| `@beavle/account` | `apps/account` | account.beavle.com | `npx turbo-ignore @beavle/account` |
| `@beavle/app` | `apps/app` | app.beavle.com | `npx turbo-ignore @beavle/app` |
| `@beavle/demo` | `apps/demo` | demo.beavle.com | `npx turbo-ignore @beavle/demo` |
| `@beavle/idraw` | `apps/idraw` | idraw.beavle.com | `npx turbo-ignore @beavle/idraw` |
| `@beavle/estimos` | `apps/estimos` | estimos.beavle.com | `npx turbo-ignore @beavle/estimos` |
| `@beavle/loc8d` | `apps/loc8d` | loc8d.beavle.com | `npx turbo-ignore @beavle/loc8d` |
| `@beavle/waves` | `apps/waves` | waves.beavle.com | `npx turbo-ignore @beavle/waves` |
| `@beavle/siteos` | `apps/siteos` | siteos.beavle.com | `npx turbo-ignore @beavle/siteos` |
| `@beavle/orbitos` | `apps/orbitos` | orbitos.beavle.com | `npx turbo-ignore @beavle/orbitos` |

For every project:
- Framework preset: Next.js. Leave Install and Build commands at their defaults.
- Turn on "Include source files outside of the Root Directory in the Build Step" (needed because apps import `packages/*`).
- Node.js version: 20.x or newer (`engines.node` is `>=20.9.0`).
- A push to `main` deploys production; other branches get preview URLs. Previews on `*.vercel.app` cannot share the login cookie.
- A change in `packages/` rebuilds every app that depends on it. Deploys are not atomic across apps, so keep shared changes backward compatible.

## Environment variables
Copy from the root `.env.example` and each `apps/<name>/.env.example`. Set them per project, or as team-level shared variables.
- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`: account, launcher and the six modules (same values).
- `SUPABASE_SERVICE_ROLE_KEY`: server only; account app and server-side access checks. Never a `NEXT_PUBLIC_` variable.
- Cookie domain: nothing to set. It defaults to `.beavle.com` in production (override with `NEXT_PUBLIC_COOKIE_DOMAIN`). Vercel preview URLs get a host-only cookie. Full list: `docs/WIRING.md`.
- Paystack, Flutterwave, Resend keys: account app only.

## DNS
At your DNS provider, one record per host: `www`, `account`, `app`, `demo`, `idraw`, `estimos`, `loc8d`, `waves`, `siteos`, `orbitos` (CNAME to Vercel, or as Vercel's domain page instructs when you add each domain). The apex `beavle.com` should redirect to `www`.

## Supabase
- One project per environment (dev, staging, production). Apply the database with `docs/DB_OPERATIONS.md`.
- Auth redirect URLs (Phase 3 will list the exact values): `https://account.beavle.com/auth/callback` and the other auth routes, plus `http://account.localhost:3001/...` for local work.
- OAuth providers (Google, X, LinkedIn) each need the Supabase callback URL added in their own console. Phase 3 lists the exact values.

## Payments (Phase 3)
Paystack and Flutterwave webhook URLs point at the account app only, e.g. `https://account.beavle.com/api/webhooks/paystack`. The exact paths are fixed when Phase 3 builds them.
