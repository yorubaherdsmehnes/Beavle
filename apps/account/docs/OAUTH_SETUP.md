# OAuth Setup (Google, X, LinkedIn) with Supabase

All provider console UI steps below are **NOT VERIFIED** because third-party developer dashboards change frequently.

## Redirect / Callback URLs

### Supabase Auth Callback URL (configure in each OAuth provider)
- Local: `http://127.0.0.1:<SUPABASE_LOCAL_PORT>/auth/v1/callback` or `<NEXT_PUBLIC_SUPABASE_URL>/auth/v1/callback` (replace with actual Supabase project callback URL)
- Production: `<PRODUCTION_SUPABASE_URL>/auth/v1/callback`

### App Callback / Return URLs (configure in Supabase Auth Redirect URLs)
- Account callback:
  - Local: `http://account.beavle.test:3001/auth/callback`
  - Production: `https://account.beavle.com/auth/callback`
- SiteOS return targets:
  - Local: `http://siteos.beavle.test:3008/siteos`
  - Production: `https://siteos.beavle.com/siteos`

## 1. Google OAuth
- **Where to create (NOT VERIFIED):** Google Cloud Console -> APIs & Services -> Credentials -> Create Credentials -> OAuth client ID (Web application).
- **Authorized redirect URIs (NOT VERIFIED):** Add `<SUPABASE_URL>/auth/v1/callback`.
- **Scopes:** `openid`, `email`, `profile`.
- **Supabase Dashboard fields (NOT VERIFIED):** Authentication -> Providers -> Google -> enable toggle, paste Client ID and Client Secret.
- **Env vars:** Configured in Supabase dashboard / environment rather than app `.env.example` (no provider OAuth secret names appear in `BEAVLE_SEED.txt`).

## 2. X (Twitter) OAuth 2.0

Use Supabase's **X / Twitter (OAuth 2.0)** provider (id `x`), not the legacy Twitter (OAuth 1.0a) one.
Checked against Supabase's docs on 2026-12-15; X's developer portal UI still moves around, so treat the click paths as a guide.

**X Developer Portal** (developer.x.com -> Project & App -> User authentication settings -> Set up)
- App type: **Web App, Automated App or Bot** (confidential client, so you get a Client Secret).
- Type of access: OAuth 2.0.
- **Turn ON "Request email from users".** Supabase's `x` provider asks X for the `users.email` scope; if the app
  does not have this switch on, X rejects the authorize request with a 400 ("Something went wrong... you weren't
  able to give access to the App"). X will then require Privacy Policy and Terms of Service URLs on the app.
- Callback URI: `<SUPABASE_URL>/auth/v1/callback` (copy the exact value shown on the Supabase provider page).
- Website URL: `https://account.beavle.com`.
- Keys and tokens -> OAuth 2.0 Client ID and Client Secret.

**Supabase Dashboard** (Authentication -> Providers -> X / Twitter (OAuth 2.0))
- Enable, paste Client ID and Client Secret, save.
- Turn ON **Allow users without an email**. Plenty of X accounts have no confirmed email; without this they cannot sign in.
- Authentication -> Sign In / Providers -> turn ON **Manual linking** (the /account page uses `linkIdentity`).

**What the app does for X users without an email**
- They sign in fine, but `user.email` is null. /account shows "Email & Verification" so they can add one
  (`updateUser({ email })`, confirmation link comes back through `/auth/callback?token_hash=...&type=email_change`).
- `POST /api/checkout/init` refuses until the email is verified, so nobody can pay without one.
- X will not auto-link to an existing Google/email account (no verified email to match), so those users link X
  manually from /account while signed in.

## 3. LinkedIn OIDC OAuth
- **Where to create (NOT VERIFIED):** LinkedIn Developers -> Create App -> Auth tab.
- **Authorized redirect URLs (NOT VERIFIED):** Add `<SUPABASE_URL>/auth/v1/callback`.
- **Scopes / Products (NOT VERIFIED):** Sign In with LinkedIn using OpenID Connect (`openid`, `profile`, `email`).
- **Supabase Dashboard fields (NOT VERIFIED):** Authentication -> Providers -> LinkedIn (OIDC) -> enable toggle, paste Client ID and Client Secret.
- **Env vars:** Configured in Supabase dashboard / environment (no provider OAuth secret names appear in `BEAVLE_SEED.txt`).
