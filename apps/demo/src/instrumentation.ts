// Runs once when the Next.js server starts (`next dev`, `next start`, Vercel cold start).
// Pre-warms the HOMES+WaVES reference data so the FIRST page request finds it already cached
// instead of waiting on the API (up to its 4s timeout). Never throws: a failure just means the
// first request loads it the normal way.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { loadDomainData } = await import("@/lib/domain-data/server");
  void loadDomainData();
}
