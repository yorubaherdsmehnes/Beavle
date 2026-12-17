# Phase 3 Manual Verification Checklist (Account & Billing)

1. Email Sign-Up on `/signup` with a brand-new address -> "We emailed a sign-in link" screen, email arrives with a button AND a code.
2. Same browser: click the button -> `/auth/confirm` flashes "Signing you in..." -> lands on `/account` with the email verified (`email_confirmed_at` set).
3. Other device: open the emailed link in a different browser/phone -> page shows the code; type it on the original `/login` page -> signed in.
3b. Type the code from the email body directly (never opening the link) -> signed in. Wrong code -> friendly error, no crash.
3c. Request twice -> only the newest email works. Request 4 times within 10 minutes for one address -> "Too many attempts".
3d. Existing user (e.g. already signed up with Google, same email) signs in by email -> lands in the SAME account, not a duplicate.
4. Google Sign-In via `/login` -> session cookie set and `/account` loads.
5. X Sign-In via `/login` -> sign-in succeeds.
6. X Without Email Prompt -> `/account` shows add/verify email prompt when email is missing/unverified.
7. Safe `return_to` From `idraw.localhost` -> `/login?return_to=http://idraw.localhost:3004/projects` redirects back; `//evil.com` falls back to `/account`.
8. Old password URLs: `/forgot-password` and `/reset-password` redirect to `/login` with the "no longer uses passwords" message.
9. Link Additional Provider -> link another OAuth provider on `/account`.
10. Paystack Test Checkout -> enable `CHECKOUT_ENABLED=true`, pay on `/plans` with Paystack test card, verify 30-day credit in `my_active_access`.
11. Flutterwave Test Checkout -> pay on `/plans` with Flutterwave test card for a suite, verify separate 30-day credit.
12. Webhook Replay Idempotency -> replay valid webhook payload and verify `200` with no duplicate subscription or extra days.
13. Failed Payment -> cancel/fail payment and verify no `active` subscription row is created.
14. Expired Subscription -> set `current_period_end` in the past and confirm `my_active_access` excludes it.
15. Delete Account -> type `DELETE` on `/account`, call `POST /api/account/delete`, confirm sign-out and user removal.
