import { localHost, prodHost } from "@beavle/config";

export function getAccountOrigin(): string {
  if (process.env.NODE_ENV === "production") {
    return `https://${prodHost("account")}`;
  }
  return `http://${localHost("account")}`;
}

export function buildAuthCallbackUrl(returnTo?: string): string {
  const url = new URL("/auth/callback", getAccountOrigin());
  if (returnTo) {
    url.searchParams.set("return_to", returnTo);
  }
  return url.toString();
}

/**
 * Origins allowed to call our own API routes from the browser. In production that is only the
 * canonical account origin. In development we also accept plain localhost / 127.0.0.1 on the same
 * port, so http://localhost:3001 works as well as http://account.localhost:3001.
 */
export function getAllowedRequestOrigins(): string[] {
  const origins = [getAccountOrigin()];
  if (process.env.NODE_ENV !== "production") {
    const port = new URL(getAccountOrigin()).port;
    const suffix = port ? `:${port}` : "";
    origins.push(`http://localhost${suffix}`, `http://127.0.0.1${suffix}`);
  }
  return origins;
}
