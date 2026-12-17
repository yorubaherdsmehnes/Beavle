# Beavle Auth, OAuth & Billing Provider Settings (M3.10)

## Canonical Origins
- Local Account App: `http://account.localhost:3001`
- Production Account App: `https://account.beavle.com`

## Supabase Auth Dashboard Settings
- Site URL (Dev): `http://account.localhost:3001`
- Site URL (Prod): `https://account.beavle.com`
- Redirect URLs:
  - `http://account.localhost:3001/auth/callback`
  - `https://account.beavle.com/auth/callback`
- Email Provider: Enabled. Sign-in is passwordless (see README "Email sign-in"): we mint tokens with the admin API and send the email through Resend, so Supabase's Magic Link template is unused. Keep **Confirm email** on. Email OTP expiry stays at the default 3600s (the email says 60 minutes) and OTP length can be 6 to 10 digits (the code box accepts both).
- OAuth Providers:
  - Google: Enabled
  - X (`x`, OAuth 2.0): Enabled, with **Allow users without an email** ON. In the X app, **Request email from users** must be ON (Supabase always requests the email scope). See OAUTH_SETUP.md.
  - LinkedIn (`linkedin_oidc`): Enabled
- Identity Linking: Verified-email linking only; **Manual linking** enabled for `linkIdentity` from `/account`.

## OAuth Provider Console Callback URLs
- `https://<your-supabase-project-ref>.supabase.co/auth/v1/callback`

## Paystack & Flutterwave Settings
- Return URLs:
  - Local: `http://account.localhost:3001/checkout/return`
  - Production: `https://account.beavle.com/checkout/return`
- Paystack Webhook URL: `https://account.beavle.com/api/webhooks/paystack` (`x-paystack-signature` HMAC-SHA512)
- Flutterwave Webhook URL: `https://account.beavle.com/api/webhooks/flutterwave` (`verif-hash`)
- Test vs Live: Use test keys/secrets prior to `Jan 1, 2027` rollout.

## Email sign-in (Resend)
- Env: `RESEND_API_KEY`, `AUTH_EMAIL_FROM`, optional `AUTH_EMAIL_FROM_NAME`.
- Verify the sending domain in Resend (SPF + DKIM) or mail will land in spam or be rejected.
- Table: apply `20261216000001_rate_limit_hits.sql` (service-role only, RLS on, no policies).
- Redirect URLs: unchanged. The emailed link goes to `/auth/confirm` on the account origin, which does not go through Supabase's redirect allow list, because the session is created in the browser with `verifyOtp`.
