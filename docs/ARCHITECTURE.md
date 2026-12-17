# Architecture

```
                         one Git repo (this one)
 ┌──────────────────────────────────────────────────────────────┐
 │ apps/                      each = one Vercel project         │
 │  site  account  app  demo  idraw estimos loc8d waves siteos orbitos
 │    │      │      │    │      └────────── six modules ────────┘
 │    └──────┴──────┴────┴──────────────┬───────────────────────│
 │ packages/ (shared, never deployed alone)                     │
 │  config  types  auth  access  ui  analytics  engines         │
 └──────────────────────────────┬───────────────────────────────┘
                                │ all apps talk to
                     ┌──────────▼──────────┐
                     │ one Supabase project │  auth, profiles, suites,
                     │ per environment      │  modules, subscriptions, RLS
                     └──────────────────────┘
```

## Rules that hold the design together
1. **Config is the single source of truth.** Suites, modules, plans, hosts and ports live in `packages/config/src/definitions.ts`. `catalog.ts` derives the database shape from it, `scripts/db/generate-catalog-seed.ts` turns that into SQL, and `seed.test.ts` fails if the committed SQL drifts.
2. **One login.** The account app signs people in. The session cookie is set for `.beavle.com` in production (`packages/auth` `cookieDomain()`), so every subdomain sees it. Built: `apps/account` signs people in; see `docs/WIRING.md`.
3. **Modules ask, they do not decide.** Each module calls `packages/access` (`can()`, later `requireModule()`), which reads `user_active_access` from the database. The server decides every time; hidden buttons are cosmetic. `can()` and `requireModule()` fail closed: no active module, no access. See `docs/WIRING.md`.
4. **Only the account app handles money.** Paystack and Flutterwave checkout and webhooks live there and write `subscriptions` rows through the service role. Clients cannot write `subscriptions` (proved in `supabase/tests/rls_proof.sql`).
5. **Modules do not read each other's tables.** Module tables are prefixed (`idraw_*`, `estimos_*` ...), enforced by `npm run db:lint:ownership`. Hand-offs between modules go through types in `packages/types`.
6. **Apps deploy independently.** A change inside `apps/waves` rebuilds only WaVES. A change inside `packages/` rebuilds every app that imports it.

## Access in the database
`public.user_active_access(user_id)` returns the modules a user can use right now: active, in-period subscriptions only, unioned across suites. `past_due`, expired, canceled and future-dated rows give nothing. `public.my_active_access` is the same for the signed-in caller. Anonymous callers cannot call either.

## Install (decided, not built)
One installed PWA at `app.beavle.com` acts as the launcher and opens each module on its own subdomain. Browsers install per origin, so a module opened from the launcher shows a small browser bar. Making each module feel native would need six separate installs; not planned.
