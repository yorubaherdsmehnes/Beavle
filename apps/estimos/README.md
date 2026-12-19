# EstimOS

Standalone Next.js site. Pick a building, set its size, state and finish, edit quantities, see the cost by stage, and
download the cost estimate as a PDF or spreadsheet.

    npm install
    cp .env.example .env.local   # then fill in BEAVLE_API_URL and BEAVLE_API_KEY
    npm run dev                  # http://localhost:3004
    npm test                     # proxy, CSV, saved-estimate and shape tests
    npm run typecheck
    npm run build

## Where the numbers come from

This repo holds **no rates, formulas, quantity ratios, building templates or geometry**. Every price and quantity is
computed by the Beavle engine API (api.beavle.com). The app only draws what it is told. A snapshot carries cost and quantity per line, so the API's lite key must not return per-line costs: dividing one by the other gives the unit rate.

    Browser  ->  /api/engine/boq/...  (this app's server route)  ->  api.beavle.com   (key added server-side)

* `src/app/api/engine/[...path]/route.ts` is the only code that talks to the API. It allows exactly three calls
  (`GET boq/catalogue`, `POST boq/takeoff`, `POST boq/snapshot`), only from this site's own pages, with a body of exactly
  the documented shape (`src/lib/engine/proxyShapes.ts`), and returns only the documented fields of the answer.
  Same-origin only, 16 KB body cap, JSON only, 120/min per visitor (platform address header first), 10 s timeout,
  no redirects, https-only upstream (no login/query/fragment in the address), 512 KB answer cap, internal errors never passed back.
* `src/lib/engine/` holds the typed client (`boqApi`, `useBoq`, `boqTypes`), display helpers (`units`), the CSV export
  (`csv`) and browser-side save/load of an estimate's inputs (`savedEstimate`, validated against the live catalogue on read).
* In production a Content-Security-Policy (`next.config.ts`) limits the browser's connections to this site, so it cannot
  call the engine API directly even by mistake.
* What a visitor may pick (buildings, states, finishes, size range, buffer) comes from the API's catalogue.

## Environment

| Variable | Where | Notes |
| --- | --- | --- |
| `BEAVLE_API_URL` | server only | `https://api.beavle.com`. Plain `http` only for localhost. |
| `BEAVLE_API_KEY` | server only | One value from the API's `API_KEYS`. Never `NEXT_PUBLIC_`. Set it in the host's settings (Vercel: Production **and** Preview), never in a committed file. |
| `NEXT_PUBLIC_ESTIMOS_URL` | public | Target of "Get the full estimate". |
| `NEXT_PUBLIC_SITE_URL` | public | The beavle.com link in the nav. |

## Changing rates or buildings

Not here. Rates, formulas and templates are edited in the engine API's own repo. Template pictures live in
`public/estimos/`; the scripts that make them are kept with the API.
