# Beavle brand sync

One source of truth for the favicon and app icons: `brand/` at the repo root.
`scripts/sync-brand.mjs` copies them into every folder under `apps/`.

## Install (from the repo root)
1. Unzip this over the repo root. It adds `brand/`, `scripts/sync-brand.mjs`, and the already-synced `apps/demo` files.
2. Add two scripts to the root `package.json`:

       "brand:sync": "node scripts/sync-brand.mjs",
       "brand:check": "node scripts/sync-brand.mjs --check"

3. Run `npm run brand:sync`. It covers account, app, idraw, estimos, loc8d, waves, siteos, orbitos (and rewrites site/demo only if they drift).
4. Optional: add `npm run brand:check` to CI so an app can't drift.

## What each app gets
- `src/app/favicon.ico`, `src/app/icon.png`, `src/app/apple-icon.png` (Next.js picks these up automatically; no layout change needed)
- `public/icons/icon-192.png`, `icon-512.png`, `maskable-512.png`
- Any `manifest.ts` that still has the placeholder `icons: []` gets the three icons above. Manifests that already list icons are left alone.

To change the logo later: replace the files in `brand/`, run `npm run brand:sync`.
