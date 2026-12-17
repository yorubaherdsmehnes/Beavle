// Save / load an estimate in this browser. Only the INPUTS are stored (building, state, finish, buffer, size, edited
// quantities); the numbers are always recomputed by the API. Whatever is read back is untrusted: it is checked against
// the live catalogue before it can reach a request.
import type { BoqCatalogue, StateName, Tier } from "./boqTypes";

export const SAVED_ESTIMATE_KEY = "estimos-estimate-v1";

export interface SavedEstimate {
  v: 1;
  savedAt: string;
  templateId: string;
  state: StateName;
  tier: Tier;
  buffer: number;
  /** Keyed by building id. */
  sqmOverrides: Record<string, number>;
  /** Keyed "buildingId:itemId". */
  matOverrides: Record<string, number>;
  labOverrides: Record<string, number>;
}

const MAX_ENTRIES = 400;
const isNum = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n) && n >= 0;
const KEY_OK = /^[A-Za-z0-9_-]{1,12}(:[A-Za-z0-9_-]{1,12})?$/;

function cleanMap(raw: unknown, ids: Set<string>, keyed: boolean): Record<string, number> {
  const out: Record<string, number> = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>).slice(0, MAX_ENTRIES)) {
    if (!KEY_OK.test(k) || !isNum(v) || v > 10_000_000) continue;
    const building = keyed ? k.split(":")[0]! : k;
    if (keyed !== k.includes(":") || !ids.has(building) || building === "__proto__") continue;
    out[k] = v;
  }
  return out;
}

/** The saved estimate, made safe for this catalogue, or null if it is missing, corrupt or no longer valid. */
export function parseSavedEstimate(raw: string | null, catalogue: BoqCatalogue): SavedEstimate | null {
  if (!raw || raw.length > 200_000) return null;
  let j: Record<string, unknown>;
  try { j = JSON.parse(raw) as Record<string, unknown>; } catch { return null; }
  if (!j || typeof j !== "object" || Array.isArray(j) || j.v !== 1) return null;

  const template = catalogue.templates.find((t) => t.id === j.templateId && t.open);
  const state = catalogue.states.find((s) => s.value === j.state && s.open)?.value;
  const tier = catalogue.finishes.find((f) => f.value === j.tier && f.open)?.value;
  if (!template || !state || !tier) return null;

  const ids = new Set(catalogue.templates.map((t) => t.id));
  const locked = catalogue.limits.lockedBufferPct;
  const buffer = locked ?? (isNum(j.buffer) && j.buffer <= 15 ? j.buffer : template.defaultBufferPct);
  return {
    v: 1,
    savedAt: typeof j.savedAt === "string" ? j.savedAt.slice(0, 40) : "",
    templateId: template.id,
    state,
    tier,
    buffer,
    sqmOverrides: cleanMap(j.sqmOverrides, ids, false),
    matOverrides: cleanMap(j.matOverrides, ids, true),
    labOverrides: cleanMap(j.labOverrides, ids, true),
  };
}

export function loadSavedEstimate(catalogue: BoqCatalogue): SavedEstimate | null {
  try { return parseSavedEstimate(window.localStorage.getItem(SAVED_ESTIMATE_KEY), catalogue); } catch { return null; }
}

export function saveEstimate(payload: Omit<SavedEstimate, "v" | "savedAt">): boolean {
  try {
    window.localStorage.setItem(SAVED_ESTIMATE_KEY, JSON.stringify({ v: 1, savedAt: new Date().toISOString(), ...payload }));
    return true;
  } catch { return false; }
}
