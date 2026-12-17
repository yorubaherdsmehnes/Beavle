/**
 * Where to send the browser when /auth/callback fails.
 *
 * A signed-in user who was linking a provider from /account (e.g. the X account is already
 * linked to someone else) must land back on /account: /login bounces signed-in users straight
 * to return_to, which would silently drop the error.
 */
export function buildAuthErrorRedirect(
  origin: string,
  returnTo: string,
  message: string,
): URL {
  const isAccountReturn = returnTo === "/account" || returnTo.startsWith("/account/") || returnTo.startsWith("/account?");
  const url = new URL(isAccountReturn ? "/account" : "/login", origin);
  url.searchParams.set("error", message);
  return url;
}

/** Pull a readable message out of Supabase/provider OAuth error query params. */
export function oauthErrorMessage(params: URLSearchParams): string | null {
  const description = params.get("error_description");
  if (description) return description;
  const code = params.get("error_code") ?? params.get("error");
  if (!code) return null;
  if (code === "access_denied") return "Sign-in was cancelled.";
  return `Sign-in failed (${code}).`;
}
