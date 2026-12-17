# Beavle platform (monorepo skeleton)

One repo, ten separately deployed apps, one login, one database, one billing system.
Each folder in `apps/` is its own Next.js project and gets its own subdomain on Vercel.

| App | Production host | Local port | Purpose |
|---|---|---|---|
| `apps/site` | www.beavle.com | 3000 | Marketing site |
| `apps/account` | account.beavle.com | 3001 | Sign up, login, plans, checkout, payment webhooks |
| `apps/app` | app.beavle.com | 3002 | Installed launcher (PWA) |
| `apps/demo` | demo.beavle.com | 3003 | Free tier: scaled-down modules with ads |
| `apps/idraw` | idraw.beavle.com | 3004 | Module: design and drafting |
| `apps/estimos` | estimos.beavle.com | 3005 | Module: BOQ and estimation |
| `apps/loc8d` | loc8d.beavle.com | 3006 | Module: corridor and district |
| `apps/waves` | waves.beavle.com | 3007 | Module: viability and risk |
| `apps/siteos` | siteos.beavle.com | 3008 | Module: site execution |
| `apps/orbitos` | orbitos.beavle.com | 3009 | Module: spatial and growth |

Plans (defined once in `packages/config/src/definitions.ts`, mirrored into the database by a generated seed):
Free = demo only. EazyBuild Suite (N25,000/mo) = iDRAW, EstimOS, SiteOS. Diaspora Suite (N35,000/mo) = EstimOS, LOC8d, OrbitOS. Developers Suite (N150,000/mo) = all six. Prices exclude 7.5% VAT.

## What is real and what is a placeholder

| Part | State |
|---|---|
| Workspaces, Turborepo, TypeScript, ESLint | Working. Typecheck, lint, tests and build all pass. |
| `packages/config`, `packages/types` | Working. Suites, modules, plans, app hosts and ports. |
| `supabase/` | Working on Postgres 16 with a Supabase stub: 114 legacy migrations (cleaned) plus 5 new ones, RLS, access function, seed, rollbacks, SQL tests. Not yet run on a real Supabase project. |
| `packages/auth`, `packages/access` | Working. Session cookie, login redirects, `requireModule()` and `can()`, tested. Real Supabase/OAuth/payments not yet exercised. See `docs/WIRING.md`. |
| `packages/ui`, `analytics`, `engines` | Placeholders. |
| `apps/site` | The real marketing site (moved in from beavle_site). Log in / Sign up buttons now link to the account app. It still reads its own copy of the suites and modules, guarded by a test (that test currently fails because the site's Solutions differ from the platform's Suites; see `docs/WIRING.md`). See `docs/reports/PHASE_9_SITE_REPORT.md`. |
| `apps/account` | Real: sign up, login, plans, checkout, webhooks. Needs your keys to test end to end. |
| `apps/app` (launcher), six modules | Wired to the shared login: signed-out users go to account login, users without the module go to plans. Module screens are still skeletons. |
| `apps/demo` | Unchanged and anonymous. |

## Quick start

Requires Node 20.9+ and npm 10.

```bash
npm install
npm run typecheck && npm run lint && npm test
npm run build            # builds all 10 apps (about 2 minutes)
npm run dev              # all 10 apps on ports 3000-3009
```

Open `http://idraw.localhost:3004`. `*.localhost` names resolve to your machine in Chrome and Firefox (Phase 1 confirmed this with curl; other browsers not checked). Once sign-in exists (Phase 3), test shared cookies on `*.localhost` or real subdomains, never on `vercel.app` previews, which cannot share cookies.

## Database

```bash
npm run db:seed:check      # fails if the committed seed SQL no longer matches packages/config
npm run db:seed:generate   # regenerate the seed SQL after changing packages/config
npm run db:lint:ownership  # new tables must be shared or prefixed idraw_/estimos_/...
# Full check against a local Postgres 16 (needs psql; creates nothing outside the target DB):
PGHOST=127.0.0.1 PGPORT=5432 PGUSER=postgres PGPASSWORD=... PGDATABASE=scratch \
  node scripts/db/verify-phase2.mjs --mode local
```
See `docs/DB_OPERATIONS.md` (apply and rollback), `docs/DB_NAMING.md` (table ownership), `docs/DB_BRIDGE.md` (old entitlements to new subscriptions).

## Docs
- `docs/MILESTONES.md`: every milestone across all phases, with status.
- `docs/reports/`: one report per finished phase.
- `docs/ARCHITECTURE.md`: how the pieces fit.
- `docs/WIRING.md`: how account, auth, access and every app connect; env vars; local cookie testing.
- `npm run test:e2e`: real-browser test that one login works across subdomains (see docs/WIRING.md, Tests).
- `docs/DEPLOY.md`: Vercel, DNS and Supabase settings, per app.
- `docs/INVENTORY.md`: what was found in the three source zips (Phase 0).

## What comes next
Phase 3 account app and sign-in, Phase 4 shared access package, then modules one at a time starting with iDRAW. See `docs/MILESTONES.md`.
