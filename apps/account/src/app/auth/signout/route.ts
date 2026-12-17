import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { safeReturnTo } from "@beavle/auth";
import { createServerSupabase } from "@beavle/auth/server";
import { getAccountOrigin } from "../../../lib/auth-origin";

export async function POST(request: NextRequest) {
  const cookieStore = await cookies();
  const supabase = createServerSupabase(cookieStore);
  await supabase.auth.signOut();

  const { searchParams } = new URL(request.url);
  const rawReturnTo = searchParams.get("return_to");
  const returnTo = rawReturnTo
    ? safeReturnTo(rawReturnTo, { defaultPath: "/login" })
    : "/login";

  const origin = getAccountOrigin();
  const destination = returnTo.startsWith("/")
    ? new URL(returnTo, origin).toString()
    : returnTo;

  return NextResponse.redirect(destination, { status: 303 });
}
