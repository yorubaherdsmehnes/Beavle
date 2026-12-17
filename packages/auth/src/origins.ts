import { localHost, prodHost, type AppSlug } from "@beavle/config";

/** Origin of one Beavle app: https://idraw.beavle.com in production, http://idraw.localhost:3004 locally. */
export function appOrigin(slug: AppSlug, production: boolean = process.env.NODE_ENV === "production"): string {
  return production ? `https://${prodHost(slug)}` : `http://${localHost(slug)}`;
}

/** Login URL on the account app. `returnTo` must be a full Beavle URL; the account app re-validates it with safeReturnTo. */
export function loginUrl(returnTo?: string, production?: boolean): string {
  const url = new URL("/login", appOrigin("account", production));
  if (returnTo) url.searchParams.set("return_to", returnTo);
  return url.toString();
}

/** Plans page on the account app. `module` is passed as ?module=<slug> so the page can use it later; today the page ignores it. */
export function plansUrl(moduleSlug?: string, production?: boolean): string {
  const url = new URL("/plans", appOrigin("account", production));
  if (moduleSlug) url.searchParams.set("module", moduleSlug);
  return url.toString();
}
