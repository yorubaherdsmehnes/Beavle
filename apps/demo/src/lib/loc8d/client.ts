"use client";
// Talks to the Beavle engine API through this site's own /api/engine proxy (the API key never reaches the browser).
// The API does all the ranking, scoring, portfolio and funding maths and sends back finished results only.
import { useEffect, useSyncExternalStore } from "react";

const BASE = "/api/engine/homes/loc8d/lite";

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

async function call(path: string, init?: RequestInit): Promise<any> {
  let res: Response;
  try {
    res = await fetch(BASE + path, { ...init, cache: "no-store", credentials: "same-origin" });
  } catch {
    throw new Loc8dError("NETWORK", "Could not reach the service. Check your connection and try again.");
  }
  let json: any = null;
  try { json = await res.json(); } catch { /* not JSON */ }
  if (!res.ok || !json || json.error || json.data === undefined) {
    const code = json?.error?.code ?? "UNAVAILABLE";
    const message = code === "RATE_LIMITED" ? "Too many runs in a short time. Please wait a minute and try again."
      : code === "VALIDATION_ERROR" ? (json?.error?.message ?? "Those inputs were not accepted.")
      : "The ranking service is unavailable right now. Please try again shortly.";
    throw new Loc8dError(code, message);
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

export async function rankLoc8d(req: { city: string; capitalNgn: number; landSizeOverrideSqm?: number }) {
  const wire = await call("/rank", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(req),
  });
  return { result: unpackLoc8d(wire) as any, portfolio: (wire.portfolio ?? null) as any };
}

// ---- city list and limits, loaded once and shared by every component ----
let meta: Loc8dMeta | null = null;
let inflight: Promise<void> | null = null;
const listeners = new Set<() => void>();

export function loadLoc8dMeta(): Promise<void> {
  if (meta) return Promise.resolve();
  inflight ??= call("/meta")
    .then((m) => { meta = m; listeners.forEach((l) => l()); })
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
