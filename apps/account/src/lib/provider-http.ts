import "server-only";

export interface ProviderResponse<T> {
  ok: boolean;
  status: number;
  json: T | null;
}

/** fetch with a timeout; never throws. Returns null on network failure/timeout. */
export async function providerFetch<T>(
  url: string,
  init: RequestInit,
  timeoutMs = 15_000,
): Promise<ProviderResponse<T> | null> {
  try {
    const res = await fetch(url, {
      ...init,
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
    const json = (await res.json().catch(() => null)) as T | null;
    return { ok: res.ok, status: res.status, json };
  } catch {
    return null;
  }
}
