// src/domains/estimos/engine/estimateCost.ts
//
// COPY of the cost arithmetic in app.beavle's src/domains/begin/engine/estimateCost.ts (estimateProjectCost and
// its option defaults). Keep in sync with that file. estimateTakeoffSnapshot() below lays the same takeoff out
// stage by stage for the BEGiN PDF generator, the way BoQNigeria.tsx's own exportPDF() does.
// Extension for the Quantities step: buildTakeoff() exposes the per-line rows and takes hand-edited quantity overrides;
// estimateProjectCost() is now a thin wrapper over it, so the total is the same arithmetic as before.

import {
  MATERIALS, LABOUR, STAGES,
  MATERIAL_STAGE_SPLIT, LABOUR_STAGE_SPLIT,
  TIER_MULTIPLIER, WASTAGE_PCT, LOGISTICS_PCT, PROCUREMENT_BUFFER_CATEGORIES,
  PROCUREMENT_BUFFER_DEFAULT_BY_TEMPLATE,
  materialQty, labourDays,
  VERIFICATION_NOTES,
  type BuildingTemplate, type StateName, type Tier, type MaterialRow, type LabourRow,
} from "./boqEngine";
import type { BoQReportSnapshot, BoQReportStageGroup, BoQReportStageLine } from "@/domains/estimos/pdf/generateBoQReportPdf";

/** Supervisor/Foreman (L10) is a flat share of the core build cost, as in BoQNigeria.tsx. */
const SUPERVISOR_PCT_OF_CORE_COST = 0.05;
const CORE_STAGES = Math.min(6, STAGES.length);

export interface EstimateOptions {
  state?: StateName;
  tier?: Tier;
  /** Whole number: 5 means 5%. */
  procurementBufferPct?: number;
  /** Hand-edited quantities from the Quantities step, keyed by material id (L-ids for labour days). Absent = derived. */
  overrides?: QtyOverrides;
}

export interface QtyOverrides {
  materials?: Record<string, number>;
  labour?: Record<string, number>;
}

/** BEGiN's own starting values (Abuja, Affordable). */
export const ESTIMATE_DEFAULTS = {
  state: "Abuja" as StateName,
  tier: "Affordable" as Tier,
  /** Used when the template has no entry in PROCUREMENT_BUFFER_DEFAULT_BY_TEMPLATE. */
  procurementBufferPct: 5,
} as const;

export type ResolvedEstimateOptions = Required<Omit<EstimateOptions, "overrides">>;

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

/** Every line of the takeoff behind an estimate: what the Quantities step lists and what the total is built from. */
export interface Takeoff extends CostEstimate {
  materialRows: MaterialRow[];
  labourRows: LabourRow[];
}

export function buildTakeoff(template: BuildingTemplate, opts: EstimateOptions = {}): Takeoff {
  const { state, tier, procurementBufferPct: bufferPct } = resolveOptions(template, opts);
  const matOverrides = opts.overrides?.materials ?? {};
  const labOverrides = opts.overrides?.labour ?? {};

  const materialRows: MaterialRow[] = MATERIALS.map((m) => {
    const qty = matOverrides[m.id] ?? materialQty(m.id, template);
    const tierMult = (TIER_MULTIPLIER[m.category] || {})[tier] ?? 1;
    const rate = (state === "Abuja" ? m.abuja : m.lagos) * tierMult;
    const wastagePct = WASTAGE_PCT[m.category] || 0;
    const logisticsPct = (LOGISTICS_PCT[m.category] || [0, 0])[state === "Abuja" ? 0 : 1];
    const bufferShare = PROCUREMENT_BUFFER_CATEGORIES.has(m.category) ? bufferPct / 100 : 0;
    const base = qty * rate;
    const wastageCost = base * wastagePct;
    const bufferCost = base * bufferShare;
    const logisticsCost = (base + wastageCost + bufferCost) * logisticsPct;
    return {
      ...m, qty, rate, tierMult, wastagePct, wastageCost,
      bufferPct: bufferShare, bufferCost, logisticsPct, logisticsCost,
      cost: base + wastageCost + bufferCost + logisticsCost,
    };
  });

  const baseLabour: LabourRow[] = LABOUR.map((l) => {
    const days = labOverrides[l.id] ?? labourDays(l.id, template);
    const rate = state === "Abuja" ? l.abuja : l.lagos;
    return { ...l, days, rate, wastageCost: 0, bufferCost: 0, logisticsCost: 0, cost: days * rate };
  });

  // Core stages 1-6: each line's cost times its share of that stage.
  let core = 0;
  for (let s = 0; s < CORE_STAGES; s++) {
    for (const r of materialRows) core += r.cost * ((MATERIAL_STAGE_SPLIT[r.id] || [])[s] ?? 0);
    for (const r of baseLabour) core += r.cost * ((LABOUR_STAGE_SPLIT[r.id] || [])[s] ?? 0);
  }

  // Supervisor/Foreman is a flat share of the core cost, so its days/rate are display-only ("5 % of build cost").
  const supervisor = core * SUPERVISOR_PCT_OF_CORE_COST;
  const labourRows = baseLabour.map((r): LabourRow =>
    r.id === "L10"
      ? { ...r, days: SUPERVISOR_PCT_OF_CORE_COST * 100, unit: "% of build cost", rate: 0, cost: supervisor }
      : r);

  return {
    state, tier,
    materialRows, labourRows,
    materials: materialRows.reduce((sum, r) => sum + r.cost, 0),
    labour: labourRows.reduce((sum, r) => sum + r.cost, 0),
    total: core + supervisor,
  };
}

export function estimateProjectCost(template: BuildingTemplate, opts: EstimateOptions = {}): CostEstimate {
  const { state, tier, materials, labour, total } = buildTakeoff(template, opts);
  return { state, tier, materials, labour, total };
}

/**
 * The takeoff laid out stage by stage in the shape generateBoQReportPdf prints. This is BoQNigeria.tsx's exportPDF()
 * snapshot, built from buildTakeoff() so hand-edited quantities flow into the PDF and its grand total is exactly the
 * total shown on screen (stages 1-6 plus the Supervision line).
 */
export function estimateTakeoffSnapshot(template: BuildingTemplate, opts: EstimateOptions = {}): BoQReportSnapshot {
  const takeoff = buildTakeoff(template, opts);
  const { procurementBufferPct } = resolveOptions(template, opts);

  const stageGroups: BoQReportStageGroup[] = [];
  for (let s = 0; s < CORE_STAGES; s++) {
    const lines: BoQReportStageLine[] = [];
    for (const r of takeoff.materialRows) {
      const frac = (MATERIAL_STAGE_SPLIT[r.id] || [])[s] ?? 0;
      if (!frac) continue;
      lines.push({ name: r.name, unit: r.unit, qty: String(r.qty ?? ""), fracLabel: `${Math.round(frac * 100)}%`, cost: r.cost * frac });
    }
    for (const r of takeoff.labourRows) {
      const frac = (LABOUR_STAGE_SPLIT[r.id] || [])[s] ?? 0;
      if (!frac) continue;
      lines.push({ name: r.name, unit: r.unit, qty: String(r.days ?? ""), fracLabel: `${Math.round(frac * 100)}%`, cost: r.cost * frac });
    }
    stageGroups.push({ name: STAGES[s], lines, subtotal: lines.reduce((sum, l) => sum + l.cost, 0) });
  }
  const supervisorLines: BoQReportStageLine[] = takeoff.labourRows
    .filter((r) => r.id === "L10")
    .map((r) => ({ name: r.name, unit: r.unit, qty: String(r.days ?? ""), fracLabel: "100%", cost: r.cost }));
  stageGroups.push({ name: STAGES[6] ?? "Supervision", lines: supervisorLines, subtotal: supervisorLines.reduce((sum, l) => sum + l.cost, 0) });

  return {
    templateName: template.name,
    geometrySource: template.geometry?.geometrySource === "survey" ? "survey" : "template",
    state: takeoff.state,
    tier: takeoff.tier,
    generatedAt: Date.now(),
    stageGroups,
    wastageTotal: takeoff.materialRows.reduce((sum, r) => sum + r.wastageCost, 0),
    bufferTotal: takeoff.materialRows.reduce((sum, r) => sum + r.bufferCost, 0),
    procurementBufferPct,
    logisticsTotal: takeoff.materialRows.reduce((sum, r) => sum + r.logisticsCost, 0),
    grandTotal: stageGroups.reduce((sum, g) => sum + g.subtotal, 0),
    verificationNotes: VERIFICATION_NOTES,
  };
}
