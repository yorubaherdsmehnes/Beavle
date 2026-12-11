# Phase 9 (part): marketing site moved into apps/site

Date: 2026-12-11. Source: `beavle_site_1.zip`.

## What moved
- 68 files into `apps/site/src` (61 code and style files that are actually imported, 7 image and text files such as icons and share cards), plus `public/` (logos, icons, `llms.txt`, hero image).
- The site's own cleanup scripts were applied: the Products, About and How it works pages and their two components (`UnitCard`, `ProductPanels`) were removed, and so were the old `icon.svg` and `opengraph-image.tsx`, which would have overridden the new PNG icons.

## What was left out
The zip carried folders and files that no page imports and that its own `tsconfig.json` excluded: `src/domains/homes/*`, `src/shared/layout/AvatarMenu.tsx`, `src/hooks/useFabBottom.ts`, `src/components/{Countdown,FooterGate,ModalButton,ModalProvider,SplitDemo}.tsx`, `src/config/{faq,units}.ts`, plus a second copy of `packages/`, `supabase/`, root configs and lockfile. Nothing in the running site uses them. They are still in the zip if you want any back.

## Changes beyond moving files
1. **Inter font path.** `layout.tsx` read the font files from `../../node_modules/@fontsource/inter/...`, which only works when the app has its own `node_modules`. In this repo npm keeps packages at the root, so the build failed. The five font files now live in `apps/site/src/app/fonts/` and `@fontsource/inter` and `@fontsource/fraunces` (unused) were removed from the dependencies.
2. **Lint.** Ten errors against the repo's ESLint rules, all unused imports or constants, one unused prop, and a lint comment for a rule this repo does not load. Removed; no change to what the site shows.
3. **Canonical address.** `SITE_URL` defaulted to `https://beavle.com`. `docs/DEPLOY.md` redirects the bare domain to `www`, so the default is now `https://www.beavle.com` (canonical links, sitemap, share cards). `public/llms*.txt` and the legal text still say `https://beavle.com`; those links redirect to `www`.
4. **Drift test.** `src/config/catalog-drift.test.ts` compares the site's suites, prices, module lists and module wording with `packages/config`.
5. **Config.** `package.json` (Tailwind, PostHog, lucide-react added; Next and React stay on the repo's pinned versions), `next.config.ts` (PostHog proxy and the two redirects added, repo settings kept), `postcss.config.mjs`, `.env.example`, `README.md`. Root `package-lock.json` updated.

## Checks
| Check | Result |
|---|---|
| `npm run typecheck` (all 17 tasks) | pass |
| `npm run lint` | pass |
| `npm test` (config: 11, site: 2) | pass |
| `npm run db:seed:check` | pass |
| `next build` for `apps/site` | pass, with the two Google fonts replaced by empty stand-ins, because the build machine had no internet. Not yet built with the real fonts |
| `next start`, 15 URLs (pages, sitemap, robots, manifest, icons) | all answer 200; `/homes` and `/engines` redirect (308) |

## Not done
- Sign up / Log in / Open app buttons (M9.3). The site has no link to `account.beavle.com` yet; that waits for Phase 3.
- Suites and modules pages still read `landing.ts`, not `packages/config` (M9.2). The drift test is the guard until they do.
- Button audit on `/install` (M9.4). The install buttons are disabled until the rollout date.
- The other nine apps were not rebuilt. Only `apps/site` changed, but `npm run build` for all ten has not been re-run.
