/** Best-effort client IP from proxy headers (Vercel sets x-forwarded-for). */
export function getIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || "unknown";
  return request.headers.get("x-real-ip") ?? "unknown";
}

/**
 * Rejects browser requests whose Origin is not one of ours. Requests with no Origin header
 * (server-to-server, curl) pass: pair this with rate limiting, not instead of it.
 */
export function isAllowedOrigin(request: Request, allowedOrigins: string[]): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  return allowedOrigins.includes(origin);
}
