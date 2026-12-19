# Beavle demos

Next.js 16 (App Router). One site with a router page and four demos: LOC8d, EstimOS, iDRAW and SiteOS.

## LOC8d demo (`/loc8d`)
The page body is the same code as the standalone LOC8d (`src/domains/homes`), with four differences:

- It is labelled DEMO: a strip under the site bar, and a DEMO mark on the PDF headers.
- Abuja and Lagos only, one district each (Gwarinpa and Ajah), budgets up to $100,000 at a fixed ₦1,350/$, manual plot sizes 300 to 1,000 m².
- No portfolio split.
- The over-limit screen links to the full LOC8d.

The limits are enforced on the server, in `src/app/api/engine/[...path]/route.ts`, not in the screens: the route rejects
anything outside them before the API is called and trims the answer to the one demo district. `src/config/lite.ts` holds the numbers.
`npm test` covers them (`src/app/api/engine/__tests__/loc8dDemo.test.ts`).

No scoring, rates, market data or tuning numbers are in this app. They come from the Beavle engine API through the route above.

## Environment (`.env.example`)
`BEAVLE_API_URL` and `BEAVLE_LITE_API_KEY` are server-side only. Never prefix them with `NEXT_PUBLIC_`.
