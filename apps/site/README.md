# apps/site: the Beavle marketing site (www.beavle.com)

Next.js 16 (App Router) + Tailwind 4. Fully static: one route per page, SEO files and analytics.

    npm install            # from the repo root
    npm run dev -w @beavle/site     # http://localhost:3000
    npm test -w @beavle/site

## Pages
- `/` hero and links to everything else
- `/suites`, `/suites/[slug]`: the three suites and a subscribe form for each (eazybuild, jv-desk, pd-viability)
- `/modules`, `/modules/[slug]`: modules and engines on one page (NCID, DCID, BMED and the non-reliance notice under `#engines`), plus a preview per module
- `/plots`, `/waves`: product pages. `/homes` redirects to `/plots`, `/engines` to `/modules#engines`
- `/install`: a standalone screen with its own top bar (the site header, footer and floating Install button are hidden there by `ChromeGate`)
- `/adverts`, `/help`, `/help/[topic]`, `/contact`, `/careers`, `/news`, `/data-security`, `/data-governance`, `/privacy`, `/terms`, `/cookies`

## Edit things here
- `src/config/site.ts`: site name, URLs, tool links, page list (drives nav, footer, sitemap)
- `src/config/landing.ts`: suites, modules, prices and copy for the home page. **Keep it equal to `packages/config`**: `src/config/catalog-drift.test.ts` fails if suites, prices, module lists or module wording differ
- `src/app/*/page.tsx`: page copy
- `.env.example`: every environment variable the site reads (all optional, all public)

## Fonts
Inter is self-hosted from `src/app/fonts/` (it used to be read from `node_modules`, which breaks when npm moves packages to the repo root). Plus Jakarta Sans and JetBrains Mono come from Google Fonts at build time, so the build machine needs internet.

## Analytics
GA4, PostHog (proxied at `/ingest`), Microsoft Clarity and Bing UET load only when their env var is set. All calls go through `src/lib/analytics.ts`. There is no cookie banner: see `/privacy` and `/cookies`.

## Legal
`/privacy`, `/terms` and `/cookies` are drafts. Have a Nigerian lawyer review them before launch.
