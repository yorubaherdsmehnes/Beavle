import { NextResponse } from "next/server";
import { safeReturnTo } from "@beavle/auth";
import { createAdminSupabase } from "@beavle/auth/server";
import { getAccountOrigin, getAllowedRequestOrigins } from "../../../../lib/auth-origin";
import { sendSignInEmail } from "../../../../lib/auth/sendSignInEmail";
import {
  buildConfirmFragment,
  isNonceHash,
  normaliseEmail,
} from "../../../../lib/auth/signin-link";
import { checkRateLimit } from "../../../../lib/rate-limit";
import { getIp, isAllowedOrigin } from "../../../../lib/request-guards";

// The single email sign-in / sign-up endpoint. No passwords anywhere.
//
// One Supabase token is minted per request (admin.generateLink creates the account if the email
// is new, so this is both sign-up and sign-in) and we mail it ourselves, as a link only. The code is NOT in the email body: it rides in the link fragment and
// /auth/confirm shows it only when the link is opened on a different device.
// The link always points at OUR canonical origin, never at the request's Host header.

const LINK_EXPIRES_IN_MINUTES = 60; // matches Supabase's default email OTP expiry
const SEND_FAILED = "We couldn't send your sign-in email. Please try again in a moment.";

// In development, append the real reason so a misconfigured env is obvious in the browser.
// Never in production: it could leak provider details.
function failMessage(reason: unknown): string {
  if (process.env.NODE_ENV !== "development") return SEND_FAILED;
  const detail = reason instanceof Error ? reason.message : String(reason);
  return `${SEND_FAILED} [dev: ${detail}]`;
}

export async function POST(request: Request) {
  if (!isAllowedOrigin(request, getAllowedRequestOrigins())) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: { email?: unknown; returnTo?: unknown; nonceHash?: unknown } | null = null;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const email = normaliseEmail(body?.email);
  if (!email) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }
  if (!isNonceHash(body?.nonceHash)) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const nonceHash = body.nonceHash as string;
  const returnTo = safeReturnTo(typeof body?.returnTo === "string" ? body.returnTo : null);

  // Every call can create an account and send an email: cap per IP and per address.
  const [byIp, byEmail] = await Promise.all([
    checkRateLimit(`signin-ip:${getIp(request)}`, 10, 10),
    checkRateLimit(`signin-email:${email}`, 3, 10),
  ]);
  if (!byIp.success || !byEmail.success) {
    return NextResponse.json(
      { error: "Too many attempts. Please wait a few minutes and try again." },
      { status: 429 },
    );
  }

  try {
    const admin = createAdminSupabase();
    const { data, error } = await admin.auth.admin.generateLink({ type: "magiclink", email });
    const props = data?.properties;
    if (error || !props?.hashed_token || !props?.email_otp) {
      console.error("[email-signin] generateLink failed:", error?.message ?? "no token returned");
      return NextResponse.json(
        { error: failMessage(error?.message ?? "no token returned from generateLink") },
        { status: 500 },
      );
    }

    const link = `${getAccountOrigin()}/auth/confirm#${buildConfirmFragment({
      tokenHash: props.hashed_token,
      code: props.email_otp,
      nonceHash,
      returnTo,
    })}`;

    await sendSignInEmail({
      to: email,
      link,
      expiresInMinutes: LINK_EXPIRES_IN_MINUTES,
    });

    // Same answer for new and existing addresses: this does not reveal who has an account.
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[email-signin] request failed:", err);
    return NextResponse.json({ error: failMessage(err) }, { status: 502 });
  }
}
