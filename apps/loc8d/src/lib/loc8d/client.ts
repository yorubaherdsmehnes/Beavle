"use client";
// Talks to the Beavle engine API through this site's own /api/engine proxy (the API key never reaches the browser).
// The API does all the ranking, scoring, portfolio and funding maths and sends back finished results only.
import { useEffect, useSyncExternalStore } from "react";
import { publicError } from "@/lib/errors/client";

const BASE = "/api/engine/homes/loc8d";

export type Loc8dMeta = {
  cities: { city: string; districts: number }[];
  minSearchSqm: number;
  softCapitalCeilingNgn: number;
};

export class Loc8dError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

// Only two failures are explained to the visitor, because they can fix them themselves: a rejected input and a rate
// limit. Everything else is "the page is broken" plus an Error ID that finds the real cause in the server logs.
async function call(path: string, init?: RequestInit): Promise<any> {
  let res: Response;
  try {
    res = await fetch(BASE + path, { ...init, cache: "no-store", credentials: "same-origin" });
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") throw err; // a newer request replaced this one
    if (typeof navigator !== "undefined" && navigator.onLine === false) throw new Loc8dError("OFFLINE", "You appear to be offline.");
    throw new Loc8dError("NETWORK", publicError(err, "loc8d/client:network"));
  }
  let json: any = null;
  try { json = await res.json(); } catch { /* not JSON */ }
  if (!res.ok || !json || json.error || json.data === undefined) {
    const code: string = json?.error?.code ?? "UNAVAILABLE";
    if (code === "RATE_LIMITED") throw new Loc8dError(code, "Too many runs in a short time. Please wait a minute.");
    if (code === "VALIDATION_ERROR") throw new Loc8dError(code, json?.error?.message ?? "Those inputs were not accepted.");
    // The proxy already logged the real cause and put its Error ID in the message. Anything else (an HTML error page
    // from the host, a broken body) is logged from here under a fresh ID.
    if (typeof json?.error?.errorId === "string" && typeof json?.error?.message === "string") throw new Loc8dError(code, json.error.message);
    throw new Loc8dError(code, publicError(new Error(`unexpected answer: HTTP ${res.status} ${code}`), "loc8d/client:response"));
  }
  return json.data;
}

/** Rebuilds the full result shape the screens expect from the compact wire format. */
export function unpackLoc8d(p: any) {
  if (p.overCapitalCeiling || p.insufficientCapital) { const { portfolio, ...rest } = p; return rest; }
  const hydrate = (d: any) => ({ ...p.entries[d.id], ...d });
  const out: any = { insufficientCapital: false, totalScreened: p.totalScreened, totalEligible: p.totalEligible };
  for (const k of Object.keys(p.lists)) out[k] = p.lists[k].map(hydrate);
  out.allEligibleScored = p.order.map((id: string) => p.entries[id]);
  return out;
}

export async function rankLoc8d(req: { city: string; capitalNgn: number; landSizeOverrideSqm?: number }, signal?: AbortSignal) {
  const wire = await call("/rank", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(req),
    signal,
  });
  return { result: unpackLoc8d(wire) as any, portfolio: (wire.portfolio ?? null) as any };
}

// ---- city list and limits, loaded once and shared by every component ----
let meta: Loc8dMeta | null = null;
let inflight: Promise<void> | null = null;
const listeners = new Set<() => void>();

// The city list only refines what the form already shows (it has sensible defaults), so a failure here is never shown:
// it is retried once shortly after, and again on the next call.
export function loadLoc8dMeta(): Promise<void> {
  if (meta) return Promise.resolve();
  const attempt = () => call("/meta").then((m) => { meta = m; listeners.forEach((l) => l()); });
  inflight ??= attempt()
    .catch(() => new Promise<void>((resolve) => setTimeout(resolve, 1500)).then(attempt))
    .catch(() => { /* try again on the next call */ })
    .finally(() => { inflight = null; });
  return inflight;
}

export function useLoc8dMeta(): Loc8dMeta | null {
  useEffect(() => { void loadLoc8dMeta(); }, []);
  return useSyncExternalStore(
    (cb) => { listeners.add(cb); return () => { listeners.delete(cb); }; },
    () => meta,
    () => null,
  );
}
