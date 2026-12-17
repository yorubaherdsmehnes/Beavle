import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { User } from "@supabase/supabase-js";
import { sessionCookieOptions } from "./cookie";

export interface UpdateSessionProxyResult {
  response: NextResponse;
  user: User | null;
  authError: unknown | null;
}

export async function updateSessionProxy(
  request: NextRequest,
): Promise<UpdateSessionProxyResult> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
  // Same options as the server and browser clients, so a cookie refreshed here is the same cookie they read.
  const cookieOptions = sessionCookieOptions(
    {
      COOKIE_DOMAIN: process.env.COOKIE_DOMAIN,
      NEXT_PUBLIC_COOKIE_DOMAIN: process.env.NEXT_PUBLIC_COOKIE_DOMAIN,
      NEXT_PUBLIC_LOCAL_DOMAIN: process.env.NEXT_PUBLIC_LOCAL_DOMAIN,
      NODE_ENV: process.env.NODE_ENV,
      VERCEL_ENV: process.env.VERCEL_ENV,
    },
  );

  const { name: _cookieName, ...setOptions } = cookieOptions;
  void _cookieName;

  let response = NextResponse.next({
    request,
  });

  if (!url || !anonKey) {
    return { response, user: null, authError: null };
  }

  const supabase = createServerClient(url, anonKey, {
    cookieOptions,
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({
          request,
        });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, {
            ...setOptions,
            ...options,
          });
        }
      },
    },
  });

  // Single auth call: refreshes expired tokens onto response cookies and returns user.
  const { data, error } = await supabase.auth.getUser();
  return {
    response,
    user: error ? null : (data.user ?? null),
    authError: error ?? null,
  };
}
