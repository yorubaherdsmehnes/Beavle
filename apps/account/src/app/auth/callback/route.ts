import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { safeReturnTo } from "@beavle/auth";
import { createServerSupabase } from "@beavle/auth/server";
import { getAccountOrigin } from "../../../lib/auth-origin";
import { buildAuthErrorRedirect, oauthErrorMessage } from "../../../lib/auth-errors";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as
    | "signup"
    | "recovery"
    | "email_change"
    | "email"
    | null;
  const oauthError = oauthErrorMessage(searchParams);
  const returnTo = safeReturnTo(searchParams.get("return_to"));
  const origin = getAccountOrigin();

  if (oauthError) {
    return NextResponse.redirect(buildAuthErrorRedirect(origin, returnTo, oauthError));
  }

  const cookieStore = await cookies();
  const supabase = createServerSupabase(cookieStore);

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      return NextResponse.redirect(buildAuthErrorRedirect(origin, returnTo, error.message));
    }
  } else if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type,
    });
    if (error) {
      return NextResponse.redirect(buildAuthErrorRedirect(origin, returnTo, error.message));
    }
  }

  const destination = returnTo.startsWith("/")
    ? new URL(returnTo, origin).toString()
    : returnTo;

  return NextResponse.redirect(destination);
}
