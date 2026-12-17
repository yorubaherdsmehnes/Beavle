// Server-side only (used by the /api/engine proxy). Two small gates around the engine API:
//   validateTakeoffBody: the browser may send exactly the documented request, nothing more.
//   projectResponse:     the browser gets back exactly the documented fields, nothing more.
// Types only describe shapes: no rates, rules or templates live in this app.

const ID = /^[A-Za-z0-9_-]{1,12}$/;
const MAX_ENTRIES = 200;
const MAX_QTY = 10_000_000;
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const isNum = (v: unknown, min: number, max: number): v is number => typeof v === "number" && Number.isFinite(v) && v >= min && v <= max;

function qtyMap(v: unknown): Record<string, number> | null {
  if (!isObj(v)) return null;
  const entries = Object.entries(v);
  if (entries.length > MAX_ENTRIES) return null;
  const out: Record<string, number> = {};
  for (const [k, n] of entries) {
    if (!ID.test(k) || k === "__proto__" || !isNum(n, 0, MAX_QTY)) return null;
    out[k] = n;
  }
  return out;
}

/**
 * The request the app sends for /boq/takeoff and /boq/snapshot, rebuilt field by field, or null if anything is off
 * (unknown field, wrong type, out of range). The API remains the authority on every rule.
 * A drawing's `geometry` is not accepted: this app has no drawing to price, so nobody may send one.
 */
export function validateTakeoffBody(raw: unknown): Record<string, unknown> | null {
  if (!isObj(raw)) return null;
  const allowed = new Set(["templateId", "sqm", "state", "finish", "procurementBufferPct", "overrides"]);
  if (Object.keys(raw).some((k) => !allowed.has(k))) return null;

  if (typeof raw.templateId !== "string" || !ID.test(raw.templateId) || raw.templateId === "PLAN") return null;
  if (raw.state !== "Abuja" && raw.state !== "Lagos") return null;
  if (raw.finish !== "Affordable" && raw.finish !== "Standard" && raw.finish !== "Premium") return null;
  const out: Record<string, unknown> = { templateId: raw.templateId, state: raw.state, finish: raw.finish };

  if (raw.sqm !== undefined) { if (!isNum(raw.sqm, 1, 10_000)) return null; out.sqm = raw.sqm; }
  if (raw.procurementBufferPct !== undefined) { if (!isNum(raw.procurementBufferPct, 0, 15)) return null; out.procurementBufferPct = raw.procurementBufferPct; }
  if (raw.overrides !== undefined) {
    if (!isObj(raw.overrides) || Object.keys(raw.overrides).some((k) => k !== "materials" && k !== "labour")) return null;
    const overrides: Record<string, Record<string, number>> = {};
    for (const k of ["materials", "labour"] as const) {
      if (raw.overrides[k] === undefined) continue;
      const m = qtyMap(raw.overrides[k]);
      if (!m) return null;
      overrides[k] = m;
    }
    out.overrides = overrides;
  }
  return out;
}

// ---- response projection ----------------------------------------------------------------------------------------
// A tiny shape language. A key ending in "?" is optional (so the app keeps working against an older API).
type Spec = "s" | "n" | "b" | { a: Spec } | { o: Record<string, Spec> } | { r: Spec } | { t: Spec[] } | { nullable: Spec };
export type ResponseKind = "catalogue" | "takeoff" | "snapshot";

const MAX_STRING = 1_000;
const MAX_ARRAY = 1_000;

function project(value: unknown, spec: Spec): unknown {
  if (spec === "s") { if (typeof value !== "string" || value.length > MAX_STRING) throw new Error("shape"); return value; }
  if (spec === "n") { if (typeof value !== "number" || !Number.isFinite(value)) throw new Error("shape"); return value; }
  if (spec === "b") { if (typeof value !== "boolean") throw new Error("shape"); return value; }
  if ("nullable" in spec) return value === null ? null : project(value, spec.nullable);
  if ("a" in spec) {
    if (!Array.isArray(value) || value.length > MAX_ARRAY) throw new Error("shape");
    return value.map((v) => project(v, spec.a));
  }
  if ("t" in spec) {
    if (!Array.isArray(value) || value.length !== spec.t.length) throw new Error("shape");
    return spec.t.map((s, i) => project(value[i], s));
  }
  if ("r" in spec) {
    if (!isObj(value)) throw new Error("shape");
    const entries = Object.entries(value);
    if (entries.length > MAX_ARRAY) throw new Error("shape");
    return Object.fromEntries(entries.map(([k, v]) => [k.slice(0, 64), project(v, spec.r)]));
  }
  if (!isObj(value)) throw new Error("shape");
  const out: Record<string, unknown> = {};
  for (const [rawKey, s] of Object.entries(spec.o)) {
    const optional = rawKey.endsWith("?");
    const key = optional ? rawKey.slice(0, -1) : rawKey;
    if (value[key] === undefined) { if (optional) continue; throw new Error("shape"); }
    out[key] = project(value[key], s);
  }
  return out;
}

const NUM_OR_NULL: Spec = { nullable: "n" };
const SPECS: Record<ResponseKind, Spec> = {
  catalogue: {
    o: {
      accessTier: "s",
      defaultTemplateId: "s",
      templates: { a: { o: { id: "s", name: "s", structure: "s", shortTitle: "s", shortDetail: "s", kind: "s", footprintSqm: NUM_OR_NULL, defaultBufferPct: "n", open: "b" } } },
      states: { a: { o: { value: "s", open: "b" } } },
      finishes: { a: { o: { value: "s", open: "b" } } },
      limits: {
        o: {
          sizeMin: NUM_OR_NULL, sizeMax: NUM_OR_NULL, lockedBufferPct: NUM_OR_NULL, editRangePct: NUM_OR_NULL,
          editableCategories: { nullable: { a: "s" } }, labourEditable: "b", "breakdown?": "b",
        },
      },
      "verificationNotes?": { r: "s" },
      ratesDate: "s",
    },
  },
  takeoff: {
    o: {
      accessTier: "s", templateId: "s", templateName: "s", state: "s", finish: "s", appliedBufferPct: "n",
      sqm: NUM_OR_NULL, materials: "n", labour: "n", total: "n",
      facts: { a: { t: ["s", "s"] } },
      materialRows: { a: { o: { id: "s", category: "s", name: "s", unit: "s", qty: "n" } } },
      labourRows: { a: { o: { id: "s", name: "s", unit: "s", days: "n", "cost?": "n" } } },
      "editLimits?": { r: { o: { min: "n", max: "n" } } },
      "breakdown?": { o: { stages: { a: { o: { name: "s", subtotal: "n" } } }, wastage: "n", buffer: "n", logistics: "n" } },
      "geometrySource?": "s",
    },
  },
  snapshot: {
    o: {
      templateName: "s", "geometrySource?": "s", state: "s", tier: "s", generatedAt: "n",
      stageGroups: { a: { o: { name: "s", lines: { a: { o: { name: "s", unit: "s", qty: "s", fracLabel: "s", cost: "n" } } }, subtotal: "n" } } },
      wastageTotal: "n", bufferTotal: "n", procurementBufferPct: "n", logisticsTotal: "n", grandTotal: "n",
      verificationNotes: { r: "s" },
    },
  },
};

/** The documented fields of an upstream answer, or undefined if it does not have the expected shape. */
export function projectResponse(kind: ResponseKind, data: unknown): unknown {
  try { return project(data, SPECS[kind]); } catch { return undefined; }
}
