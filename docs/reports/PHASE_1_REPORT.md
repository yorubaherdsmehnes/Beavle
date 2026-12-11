# Phase 1: Skeleton
## Milestones
| ID | Milestone | Status | Evidence (command and result, or file) |
|---|---|---|---|
| M1.1 | Root package.json, workspaces, turbo.json, shared tsconfig + eslint | DONE | `npm install` -> "added 195 packages"; files: `package.json`, `turbo.json`, `tsconfig.base.json`, `eslint.config.mjs` |
| M1.2 | 10 apps, each a building Next.js app (port, .env.example, manifest placeholder, home page with its name) | DONE | `npm run build` -> "Tasks: 10 successful, 10 total"; `npm run dev` then `curl localhost:3000..3009` returned each app's `<h1>` name |
| M1.3 | 7 packages with working exports | DONE | `npm run typecheck` -> 17 of 17 tasks successful (7 packages + 10 apps) |
| M1.4 | packages/config holds suites, modules, domains, plan table; test proves references resolve | DONE | `npm run test` -> 8 tests passed in `packages/config/src/config.test.ts` |
| M1.5 | Root scripts: dev (distinct ports), build, lint, typecheck, test | DONE | `npm run lint` clean; dev ports 3000-3009 verified by curl; `idraw.localhost:3004` returned HTTP 200 |
| M1.6 | `npm run build` passes for every app | DONE | `npm run build` -> 10 of 10 successful |

## What I verified by running it
- `npm install` (clean, no lockfile), `npm run typecheck`, `npm run lint`, `npm run test`, `npm run build`.
- `npm run dev` starts all 10 apps; each answered on its own port with its own name. `idraw.localhost:3004` resolves locally.
- Dev initially FAILED with turbo's "10 persistent tasks but concurrency of 10" error. Fixed with `"concurrency": "20"` in turbo.json, then re-verified.

## What I did NOT verify (and why)
- Deployment to Vercel and real subdomains: nothing is deployed yet.
- Cookie sharing across `*.localhost`: no auth exists until Phase 3.
- Google Fonts: the skeleton uses system fonts, so the font-fetch question does not arise yet (it matters in Phase 5).
- Config text matches `landing.ts` by my reading and copy; there is no automated diff test (Phase 9 moves the site onto packages/config).

## Files and folders created or changed (grouped, not exhaustive)
- Root: `package.json`, `package-lock.json`, `turbo.json`, `tsconfig.base.json`, `eslint.config.mjs`, `.gitignore`
- `apps/{site,account,app,demo,idraw,estimos,loc8d,waves,siteos,orbitos}`: package.json, next.config.ts, tsconfig.json, .env.example, src/app/{layout,page,manifest}
- `packages/{types,config,auth,access,ui,analytics,engines}`: package.json, tsconfig.json, src/index.ts(x); config also has `vitest.config.ts` and a test
- `supabase/migrations/` (empty, `.gitkeep`)
- `docs/MILESTONES.md`, this report

## Decisions I made that you may want to change
- **vitest pinned to 3.2.7 at the repo root, not 4.1.10** (what app_eazybuild uses). With npm 10.9.9, vitest 4.1.10 and 4.1.12 crash install with `Cannot read properties of null (reading 'edgesOut')`, even with `vite` pinned. 3.2.7 installs cleanly. Revisit when Phase 2 or 5 needs vitest 4 or a newer npm.
- Internal deps use exact version `0.1.0`, not `*`, which keeps npm resolving the workspace packages.
- Packages export TypeScript source directly; apps compile them via `transpilePackages`.
- Free plan is demo-only with no modules; paid plans derive their modules from SUITES so they cannot drift.
- Local hosts follow `<subdomain>.localhost:<port>`; ports: site 3000, account 3001, app 3002, demo 3003, modules 3004-3009.
- `packages/auth`, `access`, `analytics`, `engines` are labelled placeholders. `can()` returns false for everything (fails closed).
- Next 16.2.10 and React 19.2.4, matching beavle_site.

## Open questions for you (max 5, most important first)
1. OK to stay on vitest 3.2.7, or do you want me to chase the npm/vitest 4 problem (for example by upgrading npm)?
2. Is `www.beavle.com` the marketing site's final host, with `beavle.com` redirecting to it?
3. Is Free plan = demo only correct, with no Free access to any module subdomain?

## Things only you can do (exact values, URLs, settings)
- Nothing required for Phase 1. For later phases you will need Vercel projects (one per app), the DNS records, and Supabase / OAuth / Paystack / Flutterwave settings, all listed in Phases 3 and 11.

## Risks / known gaps
- Vitest version divergence from app_eazybuild (3.2.7 vs 4.1.10) may matter when its tests move in.
- Apps do not yet have the Tailwind or PostCSS setup the source apps use; added when real UI moves in.
- Turbo `concurrency: 20` is required for `dev` with 10 persistent apps; adding more apps is fine up to 19.
- First `next build` per app takes about 40 to 60 seconds; 10 apps take about 2 minutes on this machine.

## Next phase preview (milestone IDs and one line each)
- M2.1 Consolidate app_eazybuild migrations into `supabase/migrations`, apply to an empty Postgres.
- M2.2 profiles, suites, modules, suite_modules, subscriptions tables.
- M2.3 Entitlements view/function.
- M2.4 Row-level security.
- M2.5 Seed from packages/config with an equality test.
- M2.6 Module-prefixed tables.
- M2.7 Apply and rollback docs.
