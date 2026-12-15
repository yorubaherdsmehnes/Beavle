// Server-side loader: reads the API location from env, fetches (cached 10 min), keeps the last good copy in memory so a
// short API outage doesn't take the app down. Used by the route-group layouts (server components).
//   HOMES_WAVES_API_URL   e.g. http://localhost:4000/api/v1   (required; BEAVLE_API_URL is accepted too, as the
//                         /api/engine proxy route already does, so one variable is enough for both)
//   HOMES_WAVES_API_KEY   optional; only if the API has DOMAIN_API_KEY set. Server-side only.
//
// Perf notes (why this file looks the way it does):
//  * State lives on globalThis, not in module scope. In `next dev` every hot reload re-evaluates this module, which
//    used to wipe the cache and make the next page wait on the API again; and src/instrumentation.ts (which pre-warms
//    the cache at boot) is bundled separately from the route code, so only globalThis is shared between them.
//  * Stale-while-revalidate: once the 10-minute TTL passes, the previous copy is served immediately and refreshed in
//    the background, so no visitor ever blocks on the API just because the cache happened to expire.
import { fetchDomainData } from "./api";
import { DomainDataError, type DomainData, type DomainErrorCode } from "./types";

const TTL_MS = 10 * 60 * 1000;
export type LoadResult = { ok: true; data: DomainData; stale: boolean } | { ok: false; code: DomainErrorCode; detail: string };
export interface LoadOptions { env?: NodeJS.ProcessEnv; fetchImpl?: typeof fetch; now?: number; force?: boolean }

interface DomainCacheState { lastGood: { at: number; data: DomainData } | null; inflight: Promise<LoadResult> | null }
const g = globalThis as unknown as { __hwDomainDataCache?: DomainCacheState };
const state: DomainCacheState = (g.__hwDomainDataCache ??= { lastGood: null, inflight: null });

/** The API base URL: HOMES_WAVES_API_URL, or BEAVLE_API_URL (what the /api/engine proxy also reads). Blank counts as unset. */
function apiBaseUrl(env: NodeJS.ProcessEnv): string {
  return (env.HOMES_WAVES_API_URL?.trim() || env.BEAVLE_API_URL?.trim() || "");
}

/** One try, plus one more if the API was merely unreachable or slow (a cold start often answers on the second call).
 *  Misconfiguration and malformed data are not retried: asking again cannot fix them. */
async function fetchWithRetry(env: NodeJS.ProcessEnv, opts: LoadOptions): Promise<DomainData> {
  const attempt = () => fetchDomainData({
    baseUrl: apiBaseUrl(env), apiKey: env.HOMES_WAVES_API_KEY || undefined,
    fetchImpl: opts.fetchImpl, init: { next: { revalidate: TTL_MS / 1000 } },
  });
  try {
    return await attempt();
  } catch (e) {
    if (e instanceof DomainDataError && e.code !== "unreachable") throw e;
    return await attempt();
  }
}

function refresh(env: NodeJS.ProcessEnv, opts: LoadOptions, now: number): Promise<LoadResult> {
  let self: Promise<LoadResult> | undefined;
  self = (async (): Promise<LoadResult> => {
    try {
      const data = await fetchWithRetry(env, opts);
      state.lastGood = { at: now, data };
      return { ok: true, data, stale: false };
    } catch (e) {
      const err = e instanceof DomainDataError ? e : new DomainDataError("unreachable", String((e as Error)?.message ?? e));
      console.error(`[homes-waves] HOMES+WaVES API (${err.code}): ${err.message}`);
      if (state.lastGood && err.code !== "not_configured") return { ok: true, data: state.lastGood.data, stale: true };
      return { ok: false, code: err.code, detail: err.message };
    } finally { if (state.inflight === self) state.inflight = null; }
  })();
  state.inflight = self;
  return self;
}

export async function loadDomainData(opts: LoadOptions = {}): Promise<LoadResult> {
  const env = opts.env ?? process.env;
  const now = opts.now ?? Date.now();
  if (!opts.force && state.lastGood) {
    if (now - state.lastGood.at < TTL_MS) return { ok: true, data: state.lastGood.data, stale: false };
    // Expired: answer now with the last good copy, refresh behind the scenes.
    if (!state.inflight) void refresh(env, opts, now);
    return { ok: true, data: state.lastGood.data, stale: true };
  }
  if (state.inflight && !opts.force) return state.inflight;
  return refresh(env, opts, now);
}
export function __resetDomainDataCache() { state.lastGood = null; state.inflight = null; }
