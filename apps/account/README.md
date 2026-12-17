# Beavle Account (standalone Next.js)

The account.beavle.com app: sign up / login (passwordless email link + code, Google, X, LinkedIn),
profile, plans, Paystack + Flutterwave checkout and webhooks, account deletion.

Lives in the Beavle monorepo as `apps/account` (`@beavle/account`, port 3001). It uses the shared workspace packages
`@beavle/auth` (sessions, billing logic), `@beavle/config` and `@beavle/types`; nothing is vendored any more.
See `docs/WIRING.md` at the repo root for how the other apps connect to it.

## Run (from the repo root)
1. `npm install`
2. `cp apps/account/.env.example apps/account/.env.local` and fill it in (leave `CHECKOUT_ENABLED` off until payments are tested).
3. Apply `supabase/migrations/` to your Supabase project in filename order (see `docs/DB_OPERATIONS.md`).
4. `npm run dev -w @beavle/account`, then open http://account.localhost:3001
5. Dashboard setup: `docs/AUTH_SETTINGS.md`, `docs/OAUTH_SETUP.md`. Manual test list: `docs/PHASE_3_MANUAL_TESTS.md`.

`npm run typecheck -w @beavle/account` and `npm test -w @beavle/account` check this app; the shared logic is tested in `packages/auth`.

## Heads-up
- `POST /api/account/delete` (from the SiteOS wiring) refuses with 409 if the user has any
  `subscriptions` or `checkout_attempts` rows, so anyone who has paid cannot delete their account.
  Decide whether that is intended (src/app/api/account/delete/route.ts).
- Cross-subdomain login needs `COOKIE_DOMAIN=.beavle.com` in production, and sibling apps must use the same cookie.
- `requireUser()` (packages/auth) now takes `app` and returns users to that app's home after login (default: the launcher).

## Google One Tap
`src/components/GoogleOneTap.tsx` is shown on /login and /signup. It needs `NEXT_PUBLIC_GOOGLE_CLIENT_ID`
(the same Web client ID you pasted into Supabase's Google provider) and does nothing if that is empty.
Google gets a hashed nonce, Supabase gets the raw one (`src/lib/onetap-nonce.ts`).
In the Google client, add Authorized JavaScript origins: `http://localhost`, `http://localhost:3001`,
`https://account.beavle.com`. Test One Tap at http://localhost:3001/login.

## X OAuth
Uses Supabase's `x` (OAuth 2.0) provider through the same `AuthProviders` buttons as Google and LinkedIn.
Setup (including the "Request email from users" and "Allow users without an email" switches) is in `docs/OAUTH_SETUP.md`.
X users may have no email: they can sign in, then add and verify one on /account, and checkout stays blocked until they do.
Failures while linking a provider from /account (e.g. that X account already belongs to another user) now return to
/account with the message; sign-in failures still go to /login (`src/lib/auth-errors.ts`).

## Email sign-in (magic link + code, no passwords)
There are no passwords anywhere. `/login` and `/signup` use the same flow, and it is both sign-up and sign-in:
1. `EmailSignIn` posts the email to `POST /api/auth/email-signin`.
2. The route mints one token with `admin.generateLink({ type: "magiclink" })` (creates the account if the email is new)
   and emails it ourselves through Resend (`src/lib/auth/sendSignInEmail.ts`): a button plus a code.
3. The link is `/auth/confirm#th=...&c=...&b=...&rt=...` (everything in the URL fragment, so it never reaches server logs and
   mail scanners cannot burn the token). Opened in the **same browser** that asked for it (matched by a hashed nonce in
   localStorage, `src/lib/auth/deviceNonce.ts`) it signs in and goes to `return_to`. Opened **elsewhere** it shows the code.
4. Typing the code on `/login` calls `supabase.auth.verifyOtp({ email, token, type: "email" })`.
`return_to` is validated with `safeReturnTo` when the link is built and again when it is used. The emailed link always uses
the canonical account origin, never the request's Host header. Per-IP (10) and per-email (3) limits per 10 minutes use the
`rate_limit_hits` table.

New server env vars: `RESEND_API_KEY`, `AUTH_EMAIL_FROM` (an address on a domain verified in Resend, with SPF/DKIM),
optional `AUTH_EMAIL_FROM_NAME`. Apply `supabase/migrations/20261216000001_rate_limit_hits.sql`.
Supabase's own email templates are not used for sign-in. `npm test` includes a guard that fails if password APIs reappear.
