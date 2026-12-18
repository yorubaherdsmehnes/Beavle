# LOC8d demo: runs on the API

The /loc8d route looks and behaves as before, but none of the ranking, scoring, funding or portfolio maths is in
this app any more. The browser asks the Beavle API (through this site's own /api/engine route) and gets finished
results back. The API enforces the demo's limits, so they cannot be edited out in a browser:

1. One fixed district per city: Abuja = Gwarinpa, Lagos = Ajah. (Land prices still use the full city list.)
2. Capital capped at $100,000 at a fixed N1,350/$ rate. Above it the over-budget message links to the full LOC8d.
3. Auto-chosen plots are 300 to 600 m2; a manual plot size is accepted from 300 to 1,000 m2.

How it is wired
- Browser -> /api/engine/homes/loc8d/lite/{meta,rank} (src/app/api/engine/[...path]/route.ts) -> API /homes/loc8d/lite/*.
  The proxy holds BEAVLE_LITE_API_KEY on the server and allows only these two LOC8d calls for the demo.
  It deliberately does NOT allow the full /homes/loc8d/* calls.
- API client: src/lib/loc8d/client.ts. Screens: src/domains/homes.
- A run happens when the user presses the button. Changing inputs afterwards marks the result out of date.
- If the API is down the visitor sees a short message and can try again.

Removed from this app (they held the engine, tuning numbers and reference tables): see the git rm list in the hand-over notes.
