import type { BoqCatalogue, BoqSnapshot, BoqTakeoff, BoqTakeoffRequest } from "./boqTypes";

// Same-origin only. The browser never talks to the engine API directly and never holds a key:
// /api/engine/* is a server route that attaches the credential.
const BASE = "/api/engine/boq";

export class BoqApiError extends Error {
  constructor(public readonly status: number, public readonly code: string, message: string) {
    super(message);
    this.name = "BoqApiError";
  }
}

async function call<T>(path: string, init: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}/${path}`, { ...init, cache: "no-store", headers: { "content-type": "application/json" } });
  const body = (await res.json().catch(() => null)) as { data?: T; error?: { code?: string; message?: string } } | null;
  if (!res.ok || !body || body.data === undefined) {
    throw new BoqApiError(res.status, body?.error?.code ?? "ERROR", body?.error?.message ?? "The estimate service is unavailable. Please try again.");
  }
  return body.data;
}

export const fetchCatalogue = (signal?: AbortSignal) => call<BoqCatalogue>("catalogue", { method: "GET", signal });
export const fetchTakeoff = (req: BoqTakeoffRequest, signal?: AbortSignal) => call<BoqTakeoff>("takeoff", { method: "POST", body: JSON.stringify(req), signal });
export const fetchSnapshot = (req: BoqTakeoffRequest, signal?: AbortSignal) => call<BoqSnapshot>("snapshot", { method: "POST", body: JSON.stringify(req), signal });
