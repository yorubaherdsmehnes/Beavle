// src/domains/estimos/engine/estimateCost.ts
//
// COPY of the cost arithmetic in app.beavle's src/domains/begin/engine/estimateCost.ts (estimateProjectCost and
// its option defaults only; the PDF snapshot variant is not needed in the demo). Keep in sync with that file.

import {
  MATERIALS, LABOUR, STAGES,
  MATERIAL_STAGE_SPLIT, LABOUR_STAGE_SPLIT,
  TIER_MULTIPLIER, WASTAGE_PCT, LOGISTICS_PCT, PROCUREMENT_BUFFER_CATEGORIES,
  PROCUREMENT_BUFFER_DEFAULT_BY_TEMPLATE,
  materialQty, labourDays,
  type BuildingTemplate, type StateName, type Tier,
} from "./boqEngine";

/** Supervisor/Foreman (L10) is a flat share of the core build cost, as in BoQNigeria.tsx. */
const SUPERVISOR_PCT_OF_CORE_COST = 0.05;
const CORE_STAGES = Math.min(6, STAGES.length);

export interface EstimateOptions {
  state?: StateName;
  tier?: Tier;
  /** Whole number: 5 means 5%. */
  procurementBufferPct?: number;
}

/** BEGiN's own starting values (Abuja, Affordable). */
export const ESTIMATE_DEFAULTS = {
  state: "Abuja" as StateName,
  tier: "Affordable" as Tier,
  /** Used when the template has no entry in PROCUREMENT_BUFFER_DEFAULT_BY_TEMPLATE. */
  procurementBufferPct: 5,
} as const;

export type ResolvedEstimateOptions = Required<EstimateOptions>;

/** Fills every option from the caller's value, else the template's own default, else ESTIMATE_DEFAULTS. */
export function resolveOptions(template: BuildingTemplate, opts: EstimateOptions = {}): ResolvedEstimateOptions {
  return {
    state: opts.state ?? ESTIMATE_DEFAULTS.state,
    tier: opts.tier ?? ESTIMATE_DEFAULTS.tier,
    procurementBufferPct: opts.procurementBufferPct ?? PROCUREMENT_BUFFER_DEFAULT_BY_TEMPLATE[template.id] ?? ESTIMATE_DEFAULTS.procurementBufferPct,
  };
}

export interface CostEstimate {
  state: StateName;
  tier: Tier;
  /** Materials incl. wastage, procurement buffer and logistics (stages 1-6 share). */
  materials: number;
  /** Labour incl. the supervisor/foreman line. */
  labour: number;
  /** Total cost to build: materials + labour. */
  total: number;
}

export function estimateProjectCost(template: BuildingTemplate, opts: EstimateOptions = {}): CostEstimate {
  const { state, tier, procurementBufferPct: bufferPct } = resolveOptions(template, opts);

  const matCost = new Map<string, number>();
  let materials = 0;
  for (const m of MATERIALS) {
    const qty = materialQty(m.id, template);
    const rate = (state === "Abuja" ? m.abuja : m.lagos) * ((TIER_MULTIPLIER[m.category] || {})[tier] ?? 1);
    const logisticsPct = (LOGISTICS_PCT[m.category] || [0, 0])[state === "Abuja" ? 0 : 1];
    const base = qty * rate;
    const wastage = base * (WASTAGE_PCT[m.category] || 0);
    const buffer = PROCUREMENT_BUFFER_CATEGORIES.has(m.category) ? base * (bufferPct / 100) : 0;
    const cost = base + wastage + buffer + (base + wastage + buffer) * logisticsPct;
    matCost.set(m.id, cost);
    materials += cost;
  }

  const labCost = new Map<string, number>();
  for (const l of LABOUR) labCost.set(l.id, labourDays(l.id, template) * (state === "Abuja" ? l.abuja : l.lagos));

  // Core stages 1-6: each line's cost times its share of that stage.
  let core = 0;
  for (let s = 0; s < CORE_STAGES; s++) {
    for (const m of MATERIALS) core += (matCost.get(m.id) ?? 0) * ((MATERIAL_STAGE_SPLIT[m.id] || [])[s] ?? 0);
    for (const l of LABOUR) core += (labCost.get(l.id) ?? 0) * ((LABOUR_STAGE_SPLIT[l.id] || [])[s] ?? 0);
  }

  const supervisor = core * SUPERVISOR_PCT_OF_CORE_COST;
  labCost.set("L10", supervisor);
  const labour = LABOUR.reduce((sum, l) => sum + (labCost.get(l.id) ?? 0), 0);

  return { state, tier, materials, labour, total: core + supervisor };
}
