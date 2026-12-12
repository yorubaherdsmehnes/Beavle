// src/domains/estimos/engine/boqEngine.ts
//
// COPY of app.beavle's BEGiN engine (src/domains/begin/engine/boqEngine.ts) so EstimOS Lite prices with the same
// rates and quantity model as EstimOS. Keep in sync with that file; rates come from src/config/constants/begin.json.
//
// BEGiN engine — types, reference data (materials/labour/templates/
// geometry constants), and pure calculation functions, split out of
// the former single 2,754-line BoQNigeria.tsx so the BEGiN engine
// isn't one monolithic file. This module has no React/JSX dependency
// on purpose — everything here is data or a pure function, safe to
// import from server code, tests, or other BEGiN-adjacent modules
// without pulling in the UI tree. The UI layer (component tree, the
// step wizard, PDF export trigger) lives in ../components/BoQNigeria.tsx
// and imports everything it needs from here.
//
// Access-tier note: which BuildingTemplate ids a given user is allowed
// to select/view/export is NOT decided in here — that's
// ../access/boqAccess.ts, which reads TEMPLATES/VISIBLE_TEMPLATE_IDS
// below and layers the BEGiN/HOMES Pro gating rules on top. Keep
// gating logic out of this file; it's data + math only.

import type { LucideIcon } from "lucide-react";
import beginConstants from "@/config/constants/begin.json";

// ============================================================================
// LIVE CONSTANTS SOURCE
// ============================================================================
// All material/labour rates, cost modifiers, and geometry-derived-quantity
// ratios below are sourced from src/config/constants/begin.json, which is
// edited via /admin/constants. This is a build-time JSON import (Next.js
// resolves + hot-reloads JSON module imports in dev; production picks up
// changes on the next deploy) — there is intentionally no runtime fetch or
// caching layer here. See that file's own header/admin route for details.
// The values that used to be hardcoded further down this file have been
// removed in favour of this import so there's a single source of truth;
// where the JSON and the old hardcoded numbers disagreed, the JSON wins.

// ============================================================================
// TYPES
// ============================================================================

export type StateName = "Abuja" | "Lagos";
export type Tier = "Affordable" | "Standard" | "Premium";
export type RoofStructure = "timber" | "steel";
export type RoofCovering = "aluminium" | "tile";
export type GeometrySource = "template" | "survey";

export interface Material {
  id: string;
  category: string;
  name: string;
  unit: string;
  abuja: number;
  lagos: number;
}

export interface LabourItem {
  id: string;
  name: string;
  unit: string;
  abuja: number;
  lagos: number;
}

export interface TemplateGeometry {
  footprintSqm: number;
  storeys: number;
  units: number;
  perimeterM: number;
  partitionWallM: number;
  wallHeightM: number;
  roofPitchDeg: number;
  roofOverhangM: number;
  roofStructure: RoofStructure;
  roofCovering: RoofCovering;
  doors: number;
  windowsSqm: number;
  bathrooms: number;
  kitchens: number;
  hasStaircase: boolean;
  externalWorksSqm: number;
  geometrySource: GeometrySource;
}

export interface FenceGeometry {
  runLengthM: number;
  fenceHeightM: number;
  pillarSpacingM: number;
  gateWidthM: number;
  gateHeightM: number;
  geometrySource: GeometrySource;
}

export interface BuildingTemplate {
  id: string;
  name: string;
  size: string;
  structure: string;
  geometry?: TemplateGeometry;
  fence?: FenceGeometry;
}

export interface DerivedGeometry {
  footprintSqm: number;
  trenchVolumeM3: number;
  footingConcreteM3: number;
  hardcoreM3: number;
  blindingM3: number;
  grossWallAreaM2: number;
  netWallAreaM2: number;
  exteriorWallAreaM2: number;
  partitionWallAreaM2: number;
  structuralConcreteM3: number;
  frameConcreteM3: number;
  rebarMassKg: number;
  slabAreaM2: number;
  coveredRoofAreaM2: number;
  roofStructure: RoofStructure;
  roofCovering: RoofCovering;
  distributionBoards: number;
  wcSets: number;
  shower: number;
  kitchenSinks: number;
  totalFloorAreaM2: number;
  wallTileAreaM2: number;
  points: number;
  doors: number;
  windowsSqm: number;
  hasStaircase: boolean;
  externalWorksSqm: number;
  storeys: number;
  units: number;
}

export interface MaterialRow extends Material {
  qty: number;
  rate: number;
  tierMult: number;
  wastagePct: number;
  wastageCost: number;
  bufferPct: number;
  bufferCost: number;
  logisticsPct: number;
  logisticsCost: number;
  cost: number;
}

export interface LabourRow extends LabourItem {
  days: number;
  rate: number;
  wastageCost: number;
  bufferCost: number;
  logisticsCost: number;
  cost: number;
}

export interface StageLine {
  id: string;
  kind: "material" | "labour" | "provisional";
  name: string;
  unit: string;
  frac: number | null;
  rate?: number;
  qty?: number;
  days?: number;
  // Whole days of THIS trade's total allocated to this stage — from
  // allocateWholeUnits, so summing stageDays across all stages for a given
  // labour row always equals that row's `days` exactly. Materials/
  // provisional lines don't set this (fraction is cost-only for them).
  stageDays?: number;
  wastagePct?: number;
  bufferPct?: number;
  logisticsPct?: number;
  stageWastage: number;
  stageBuffer: number;
  stageLogistics: number;
  stageCost: number;
}

export interface StageGroup {
  name: string;
  lines: StageLine[];
  subtotal: number;
  wastageSubtotal: number;
  bufferSubtotal: number;
  logisticsSubtotal: number;
}

export interface JumpSection {
  id: string;
  label: string;
}

export interface StepDef {
  label: string;
  icon: LucideIcon;
}

export interface SavedEstimate {
  templateId?: string;
  state?: StateName;
  tier?: Tier;
  procurementBuffer?: number;
  matOverrides?: Record<string, number>;
  labOverrides?: Record<string, number>;
  savedAt?: string;
}

// ============================================================================
// DATA LAYER
// ============================================================================

// ---------------------------------------------------------------------------
// MATERIALS DATA — mirrors BoQ_Nigeria_Rates_Calculator.xlsx "Materials Rates"
// sheet. Rates reflect Aug 2026 research (direct quote or documented
// inflation adjustment where no quote was found).
//
// TODO (data quality, per review): add per-item metadata —
//   { source: "Supplier quotation" | "Market survey" | "Inflation-adjusted",
//     sourceName, quotedDate, confidence: "High" | "Medium" | "Low" }
// so rates are auditable and can be bulk-updated without touching engine code.
// ---------------------------------------------------------------------------

// Logistics/haulage markup by material category and state — a genuinely
// large share of Nigerian construction cost (bad roads, fuel, distance from
// the Lagos/Ogun manufacturing corridor to inland sites). Heavier/bulkier
// categories carry a higher % than light fittings; Abuja > Lagos throughout.
// Shown as its own visible column rather than folded silently into the rate.
//
// NOTE: laterite/hardcore assume trip pricing already includes delivery
// (hence 0%). This is an assumption, not a fact per material — expose it as
// an editable per-material/per-supplier flag rather than a hardcoded zero.
export const LOGISTICS_PCT: Record<string, [number, number]> =
  beginConstants.logisticsPct as unknown as Record<string, [number, number]>;

// Wastage allowance by material category — net theoretical quantities always
// understate what you actually buy (cutting loss, spillage, offcuts).
// Applied to quantity/cost, same % regardless of state.
export const WASTAGE_PCT: Record<string, number> = beginConstants.wastagePct;

// ---------------------------------------------------------------------------
// NIGERIAN MARKET SHORT-DELIVERY MITIGATION
// Two distinct failure modes, two distinct fixes:
//
// 1. WEIGHT/VOLUME SHORTFALL (a "50kg" cement bag actually weighing 44kg,
//    short-volume sand/granite loads) — the material is fine, there's just
//    less of it than the label says. Fixable by ordering more: an editable
//    Procurement Buffer % (separate from construction Wastage %, which is
//    about cutting/spillage loss, not supplier shortfall) applied only to
//    weight/volume-sold categories.
//
// 2. DIMENSIONAL/STRENGTH SHORTFALL (undersized rebar diameter, undersized
//    blocks, thin-gauge roofing sheet) — buying more does NOT fix this. A
//    Y12 bar rolled to 11mm has less cross-sectional area regardless of how
//    many pieces you order. These categories get a verification checklist
//    in the output instead of a quantity multiplier.
// ---------------------------------------------------------------------------
export const PROCUREMENT_BUFFER_CATEGORIES: Set<string> = new Set(["Cement & Concrete", "Filling & Sub-base"]);

export const VERIFICATION_NOTES: Record<string, string> = {
  "Reinforcement": "Verify bar diameter with a caliper or weigh a known length against standard linear-weight tables (e.g. genuine Y12 \u2248 0.888 kg/m). Require mill certificates from a NIS 117-compliant rerolling mill.",
  "Blocks & Masonry": "Check block dimensions against NIS 87 on a sample per delivery batch. Get periodic compressive-strength tests from an accredited materials lab (e.g. NBRRI) for structural walls.",
  "Roofing": "Check sheet gauge/thickness with a micrometer before acceptance \u2014 thin-gauge substitution isn't visible by eye.",
};

// Affordable / Standard / Premium finish-tier multiplier, by category.
// Only applies where spec genuinely changes with budget (tiles, paint,
// doors, windows, roofing covering, sanitary/electrical fixtures).
// Structural categories are tier-neutral — a foundation isn't built to a
// "premium" spec, only what a client sees and touches is. Standard = 1.0 =
// the researched baseline used everywhere else in this file.
export const TIER_MULTIPLIER: Record<string, Record<Tier, number>> =
  beginConstants.tierMultiplier as Record<string, Record<Tier, number>>;
export const TIERS: Tier[] = ["Affordable", "Standard", "Premium"];

export const MATERIALS: Material[] = beginConstants.materials as Material[];

export const MATERIALS_BY_ID: Map<string, Material> = new Map(MATERIALS.map((m) => [m.id, m]));

// ---------------------------------------------------------------------------
// PRACTICAL PURCHASE ROUNDING — materials are only ever bought in whole
// units of however they're actually sold (a bag, a sheet, a 12m length, a
// 5-ton-truck trip), never as a raw decimal takeoff figure. Two exceptions
// get a coarser-than-1 step because that's how they're actually quoted on
// site: aggregates (granite/sand) by the half-ton, and small hardware
// (binding wire, nails) by the 5kg increment rather than to the gram.
// Every other unit — bag, unit, sheet, length, drum, coil, roll, trip —
// rounds to whole numbers.
//
// Within its step, a quantity always rounds UP (ceiling), never down —
// the takeoff is a minimum requirement, so rounding down would silently
// under-order. This applies both to the derived quantities on the
// Quantities screen and to whatever a user types into the quantity
// override field, so a manual edit still snaps to something you could
// actually place an order for.
// ---------------------------------------------------------------------------
export function practicalRoundStep(unit?: string): number {
  if (unit === "ton") return 0.5;
  if (unit === "kg") return 5;
  return 1; // bag, unit, sheet, length, sqm, drum, coil, roll, trip
}

export function roundToPracticalUnit(qty: number, unit?: string): number {
  if (!isFinite(qty) || qty <= 0) return 0;
  const step = practicalRoundStep(unit);
  // guard against floating-point remainders (e.g. 2.0000000004) creating an
  // extra, unnecessary step above the true value
  const stepped = Math.ceil((qty - 1e-9) / step) * step;
  return Math.round(stepped * 100) / 100;
}

// ---------------------------------------------------------------------------
// WHOLE-UNIT APPORTIONMENT (largest-remainder / Hamilton method) — splits an
// already-rounded whole total (e.g. a trade's total labour days) across
// several stage fractions, returning whole numbers that ALWAYS sum back to
// `total`. This is what stage-level day counts need instead of rounding
// each stage's share independently: rounding 22 days by [0,.45,0,.25,.12,.18]
// naively (Math.ceil each share) gives 0+10+0+6+3+4 = 23, one more than the
// 22 days actually billed — the sum no longer foots. Largest-remainder
// avoids that: give every stage its floor, then hand out the leftover units
// one at a time to whichever stages had the biggest fractional remainder.
// ---------------------------------------------------------------------------
export function allocateWholeUnits(total: number, fractions: number[]): number[] {
  const n = fractions.length;
  if (total <= 0 || n === 0) return new Array(n).fill(0);

  const raw = fractions.map((f) => total * f);
  const floors = raw.map((r) => Math.floor(r));
  let remainder = total - floors.reduce((s, v) => s + v, 0);

  // Rank stage indices by fractional remainder, largest first; ties broken
  // by original order so results are deterministic.
  const order = raw
    .map((r, i) => ({ i, frac: r - floors[i] }))
    .sort((a, b) => b.frac - a.frac)
    .map((x) => x.i);

  const result = [...floors];
  for (let k = 0; k < order.length && remainder > 0; k++) {
    result[order[k]] += 1;
    remainder--;
  }
  return result; // sum(result) === total, guaranteed
}

// ---------------------------------------------------------------------------
// LABOUR DATA — mirrors BoQ_Nigeria_Rates_Calculator.xlsx "Labour Rates" sheet.
//
// TODO (per review): current engine costs labour as flat days x rate per
// template. A more defensible model ties days to measured work quantity
// (mason days per 100 blocks, tiler days per sqm, steel fixer days per tonne,
// electrician days per point, etc.) — see quantity-model spec.
// ---------------------------------------------------------------------------

export const LABOUR: LabourItem[] = beginConstants.labour as LabourItem[];

export const LABOUR_BY_ID: Map<string, LabourItem> = new Map(LABOUR.map((l) => [l.id, l]));

// ---------------------------------------------------------------------------
// TEMPLATES — building types, now carrying `geometry` (footprint, perimeter,
// wall height, openings, fixture counts, roof geometry) instead of a single
// scaling `factor`. Quantities are derived from these dimensions in
// engine/quantities.js rather than scaled off a single baseline building.
//
// geometrySource: "template" means these numbers are reasonable estimates
// for a typical building of this description, NOT taken off a specific
// drawing — replace with "survey" + real dimensions once a drawing/BIM
// model exists for an actual project. This is the audit-trail flag called
// for in the review and the quantity-model spec (section 5).
// ---------------------------------------------------------------------------

export const TEMPLATES: BuildingTemplate[] = [
  {
  id: "T01", name: "3-Bed Bungalow", size: "~160 sqm",
    structure: "Sandcrete block, RC strip foundation, timber truss (hip, 40°)",
    geometry: {
      footprintSqm: 159, storeys: 1, units: 1,
      perimeterM: 54, partitionWallM: 34, wallHeightM: 3.0,
      roofPitchDeg: 40, roofOverhangM: 0.6, roofStructure: "timber", roofCovering: "aluminium",
      doors: 9, windowsSqm: 20, bathrooms: 2, kitchens: 1,
      hasStaircase: false, externalWorksSqm: 40,
      geometrySource: "template",
    },
  },
  {
    id: "T02", name: "4-Bed Detached Duplex", size: "~300 sqm",
    structure: "Sandcrete block, RC frame ground+1, timber truss (hip, 40°)",
    geometry: {
      footprintSqm: 299, storeys: 2, units: 1, // footprint = per-floor plan area (roof covers this once)
      perimeterM: 48, partitionWallM: 60, wallHeightM: 3.0,
      roofPitchDeg: 40, roofOverhangM: 0.6, roofStructure: "timber", roofCovering: "aluminium",
      doors: 14, windowsSqm: 34, bathrooms: 4, kitchens: 1,
      hasStaircase: true, externalWorksSqm: 55,
      geometrySource: "template",
    },
  },
  {
    id: "T03", name: "2-Bed Bungalow (BQ)", size: "~120 sqm",
    structure: "Sandcrete block, strip foundation",
    geometry: {
      footprintSqm: 119, storeys: 1, units: 1,
      perimeterM: 34, partitionWallM: 14, wallHeightM: 3.0,
      roofPitchDeg: 35, roofOverhangM: 0.5, roofStructure: "timber", roofCovering: "aluminium",
      doors: 5, windowsSqm: 10, bathrooms: 1, kitchens: 1,
      hasStaircase: false, externalWorksSqm: 15,
      geometrySource: "template",
    },
  },
  {
    id: "T04", name: "1-Bed Mini Flat/Self-Contain", size: "35 sqm",
    structure: "Sandcrete block, strip foundation",
    geometry: {
      footprintSqm: 35, storeys: 1, units: 1,
      perimeterM: 26, partitionWallM: 8, wallHeightM: 3.0,
      roofPitchDeg: 35, roofOverhangM: 0.5, roofStructure: "timber", roofCovering: "aluminium",
      doors: 3, windowsSqm: 6, bathrooms: 1, kitchens: 1,
      hasStaircase: false, externalWorksSqm: 10,
      geometrySource: "template",
    },
  },
  {
    id: "T05", name: "Upper Floor Apartment Building", size: "~400 sqm (4 units, ground+1)",
    structure: "Sandcrete block, RC frame + suspended slab, timber truss (hip, 40°)",
    geometry: {
      footprintSqm: 200, storeys: 2, units: 4, // 200 sqm/floor x 2 floors = 400 sqm total
      perimeterM: 62, partitionWallM: 120, wallHeightM: 3.0,
      roofPitchDeg: 35, roofOverhangM: 0.6, roofStructure: "timber", roofCovering: "tile",
      doors: 28, windowsSqm: 56, bathrooms: 4, kitchens: 4,
      hasStaircase: true, externalWorksSqm: 60,
      geometrySource: "template",
    },
  },
  {
    id: "T06", name: "Terrace House Unit", size: "~260 sqm/unit",
    structure: "Sandcrete block, shared party walls, RC frame",
    geometry: {
      footprintSqm: 258, storeys: 2, units: 1, // 60 sqm/floor x 2 = 120 sqm/unit
      perimeterM: 34, partitionWallM: 28, wallHeightM: 3.0, // reduced perimeter: 2 sides are shared party walls
      roofPitchDeg: 35, roofOverhangM: 0.4, roofStructure: "timber", roofCovering: "aluminium",
      doors: 10, windowsSqm: 22, bathrooms: 2, kitchens: 1,
      hasStaircase: true, externalWorksSqm: 20,
      geometrySource: "template",
    },
  },
  {
    id: "T07", name: "5-Bed Executive Duplex + BQ", size: "~450 sqm",
    structure: "Sandcrete block, RC frame, timber truss (hip, 40°), higher finish spec",
    geometry: {
      footprintSqm: 447, storeys: 2, units: 1, // 150 sqm/floor main house (300 total) + 50 sqm BQ, combined footprint used for roof/slab
      perimeterM: 70, partitionWallM: 70, wallHeightM: 3.0,
      roofPitchDeg: 40, roofOverhangM: 0.6, roofStructure: "timber", roofCovering: "tile",
      doors: 16, windowsSqm: 40, bathrooms: 5, kitchens: 2,
      hasStaircase: true, externalWorksSqm: 70,
      geometrySource: "template",
    },
  },
  {
    id: "T08", name: "Small Commercial Unit", size: "100 sqm",
    structure: "Block + RC columns, larger openings",
    geometry: {
      footprintSqm: 100, storeys: 1, units: 1,
      perimeterM: 44, partitionWallM: 10, wallHeightM: 3.5,
      roofPitchDeg: 30, roofOverhangM: 0.5, roofStructure: "timber", roofCovering: "aluminium",
      doors: 4, windowsSqm: 30, bathrooms: 1, kitchens: 0,
      hasStaircase: false, externalWorksSqm: 25,
      geometrySource: "template",
    },
  },
  {
    id: "T09", name: "Warehouse/Industrial Shed", size: "300 sqm",
    structure: "Steel portal frame, block dwarf wall",
    geometry: {
      footprintSqm: 300, storeys: 1, units: 1,
      perimeterM: 70, partitionWallM: 0, wallHeightM: 1.5, // dwarf wall only — steel frame carries the rest to eaves
      roofPitchDeg: 15, roofOverhangM: 0.3, roofStructure: "steel", roofCovering: "aluminium",
      doors: 2, windowsSqm: 10, bathrooms: 1, kitchens: 0,
      hasStaircase: false, externalWorksSqm: 80,
      geometrySource: "template",
    },
  },
  {
    id: "T10", name: "Fence + Gate", size: "30m run",
    structure: "Sandcrete block wall, RC pillars",
    fence: {
      runLengthM: 30, fenceHeightM: 2.4, pillarSpacingM: 3,
      gateWidthM: 4, gateHeightM: 2.4,
      geometrySource: "template",
    },
  },
];

// Templates shown in the Building Template picker, in display order. All
// ten templates are listed. The first three (T04, T03, T01) are open to
// everyone; the rest are gated, see OPEN_TEMPLATE_IDS in
// ../access/boqAccess.ts. The first entry is also the default template
// for a new visitor, so it must stay one of the open ones.
export const VISIBLE_TEMPLATE_IDS = [
  "T04", // 1-Bed Mini Flat/Self-Contain  (open)
  "T03", // 2-Bed Bungalow                (open)
  "T01", // 3-Bed Bungalow                (open)
  "T02", // 4-Bed Detached Duplex
  "T06", // Terrace House Unit
  "T07", // 5-Bed Executive Duplex + BQ
  "T05", // Upper Floor Apartment Building
  "T08", // Small Commercial Unit
  "T09", // Warehouse/Industrial Shed
  "T10", // Fence + Gate
];

// ---------------------------------------------------------------------------
// STAGE ALLOCATION — elemental BoQ structure, mirrors the "Stage Allocation"
// sheet in BoQ_Nigeria_Rates_Calculator.xlsx. Each item's quantity is split
// across the 6 stages by fraction; fractions for a given item sum to 1.0,
// so stage subtotals always foot to the same grand total as the flat view.
// ---------------------------------------------------------------------------

export const STAGES: string[] = [
  "Substructure (Foundation to DPC)",
  "Superstructure (DPC to Roof Level)",
  "Roof & Ceiling",
  "Fixtures & Fittings",
  "Finishes (Internal)",
  "Finishes (External)",
  "Supervision",
];

export const MATERIAL_STAGE_SPLIT: Record<string, number[]> = {
  M01: [.25, .45, .05, 0, .15, .10], M02: [.5, .5, 0, 0, 0, 0], M03: [.3, .4, 0, 0, .2, .1],
  M04: [0, 0, 0, 0, .5, .5], M05: [1, 0, 0, 0, 0, 0], M06: [1, 0, 0, 0, 0, 0],
  M07: [.2, .8, 0, 0, 0, 0], M08: [0, 1, 0, 0, 0, 0], M09: [.3, .7, 0, 0, 0, 0],
  M10: [.3, .7, 0, 0, 0, 0], M11: [.4, .6, 0, 0, 0, 0], M12: [.5, .5, 0, 0, 0, 0],
  M13: [.6, .4, 0, 0, 0, 0], M14: [.3, .7, 0, 0, 0, 0], M15: [.7, .3, 0, 0, 0, 0],
  M16: [0, 1, 0, 0, 0, 0], M17: [0, .5, .5, 0, 0, 0], M18: [0, 0, 0, 0, 1, 0],
  M19: [0, .3, .7, 0, 0, 0], M20: [0, 0, 1, 0, 0, 0], M21: [0, 0, 1, 0, 0, 0],
  M22: [0, 0, 1, 0, 0, 0], M23: [0, 0, 1, 0, 0, 0], M24: [0, 0, 0, 1, 0, 0],
  M25: [0, 0, 0, 1, 0, 0], M26: [0, 0, 0, 1, 0, 0], M27: [0, 0, 0, 1, 0, 0],
  M28: [0, 0, 0, 1, 0, 0], M29: [0, 0, 0, 1, 0, 0], M30: [0, 0, 0, 1, 0, 0],
  M31: [0, 0, 0, 0, 1, 0], M32: [0, 0, 0, 0, 1, 0], M33: [0, 0, 0, 0, 1, 0],
  M34: [0, 0, 1, 0, 0, 0], M35: [0, 0, 1, 0, 0, 0], M36: [0, 0, 0, 0, .6, .4],
  M37: [0, 0, 0, 0, .5, .5], M38: [0, 0, 0, 0, 0, 1], M39: [0, 0, 0, 1, 0, 0],
  // M40 (Shower), M41 (Kitchen sink), M44 (sockets/switches) are genuine
  // final-fix items installed after finishes, so they stay 100% Fixtures &
  // Fittings. M42 (pipes), M43 (cable), M45 (distribution board) are
  // rough-in items — laid/chased into walls and under-slab BEFORE plaster/
  // screed (Superstructure stage), with only final connection/termination
  // happening at Fixtures & Fittings.
  M40: [0, 0, 0, 1, 0, 0], M41: [0, 0, 0, 1, 0, 0], M42: [0, .7, 0, .3, 0, 0],
  M43: [0, .75, 0, .25, 0, 0], M44: [0, 0, 0, 1, 0, 0], M45: [0, .5, 0, .5, 0, 0],
  M46: [0, .4, .4, 0, .2, 0], M47: [.3, 0, 0, 0, 0, .7], M48: [1, 0, 0, 0, 0, 0],
};

export const LABOUR_STAGE_SPLIT: Record<string, number[]> = {
  // L01 (Mason): previously [.3,.7,0,0,0,0] — block-laying only, split
  // across Substructure/Superstructure. Now that L01's day-count also
  // includes plastering (see labourDays "L01"), that plaster share needs
  // to land in the two Finishes stages instead, not get folded into
  // Substructure/Superstructure with the block-laying time. Weights below
  // are the block-laying / interior-plaster / exterior-plaster share of a
  // representative template's total L01 days (~38% / ~43% / ~19%) —
  // UNCALIBRATED against a specific project, since the true split shifts
  // slightly with each template's exterior-vs-partition wall ratio.
  L01: [.11, .27, 0, 0, .43, .19], L02: [.35, .65, 0, 0, 0, 0], L03: [0, .3, .7, 0, 0, 0],
  L04: [0, .5, .5, 0, 0, 0],
  // L05 (Plumber): rough-in pipework happens before plaster/screed
  // (Superstructure); final connection at Fixtures & Fittings; remaining
  // time covers snagging/testing and outdoor plumbing (soakaway, external
  // taps, drainage tie-ins) once internal and external finishes go in.
  // L06 (Electrician): conduit/cable chased into blockwork before
  // plaster (Superstructure), sockets/switches/DB terminated at Fixtures
  // & Fittings.
  L05: [0, .45, 0, .25, .12, .18], L06: [0, .5, 0, .5, 0, 0],
  L07: [0, 0, 0, 0, .55, .45], L08: [0, 0, 0, 0, 1, 0],
  L09: [.2, .3, .15, .1, .15, .1], L10: [0, 0, 0, 0, 0, 0, 1], // fully in the Supervision stage
};

// ============================================================================
// ENGINE — geometry-driven quantities/labour, formatting, validation, persistence
// ============================================================================

// ---------------------------------------------------------------------------
// GEOMETRY-BASED QUANTITY ENGINE
// Implements docs/geometry-quantity-model.md. Replaces the old
// `baseline_qty x template.factor` scaling with quantities derived from each
// template's `geometry` (footprint, perimeter, wall height, openings,
// fixture counts, roof geometry).
//
// These constants are engineering rule-of-thumb ratios (standard Nigerian
// site practice / published concrete-mix and rebar-weight tables), not
// figures taken off a specific structural drawing. They are the tunable
// surface of the model — change a constant here and every template's
// quantities update consistently, instead of hand-editing 10 baseline
// lookup tables. Flag anything you recalibrate against real site data.
// ---------------------------------------------------------------------------

export interface GeoConstants {
  trenchWidthM: number;
  trenchDepthM: number;
  footingFraction: number;
  hardcoreThicknessM: number;
  blindingThicknessM: number;
  cementBagsPerM3_1_2_4: number;
  sandM3PerM3_1_2_4: number;
  graniteM3PerM3_1_2_4: number;
  cementBagsPerM3_1_3_6: number;
  blocksPerSqm9in: number;
  blocksPerSqm6in: number;
  mortarM3PerSqmWall: number;
  cementBagsPerM3Mortar: number;
  hardcoreM3PerTrip: number;
  lateriteM3PerTrip: number;
  steelKgPerM3Footing: number;
  steelKgPerM3Frame: number;
  groundFloorFrameFactor: number;
  frameConcreteM3PerStorey: (perimeterM: number, wallHeightM: number) => number;
  screedThicknessM: number;
  cementBagsPerM3Screed: number;
  bindingWireRatio: number;
  brcSheetCoverageM2: number;
  rebarSizeSplit: Record<string, number>;
  rebarKgPerM: Record<string, number>;
  rebarLenM: number;
  formworkBoardCoverageM2: number;
  formworkFootingHeightM: number;
  formworkM2PerM3Frame: number;
  timberLenPerSqmSoftwood: number;
  timberLenPerSqmHardwood: number;
  doorRatio: Record<string, number>;
  windowRatio: Record<string, number>;
  gateAreaSqmDefault: number;
  wallTileSqmPerBathroom: number;
  wallTileSqmPerKitchen: number;
  paintCoverageSqmPerDrumPerCoat: number;
  emulsionCoats: number;
  primerCoats: number;
  textcoatCoats: number;
  pipeLengthsPerFixtureGroup: number;
  cablePerPointM: number;
  pointsPerSqm: number;
  nailKgPerTimberLength: number;
  nailKgPerFormworkSqm: number;
  roofWaterproofCoverageSqm: number;
  dpmCoverageSqm: number;
  fenceBlocksPerSqm: number;
  pillarConcreteM3: number;
  pillarSteelKg: number;
}

// frameConcreteM3PerStorey is a formula, not a scalar, so it has no field in
// begin.json's `geo` block — every other GEO value is sourced from JSON,
// this one stays a hardcoded function of two of those already-live inputs.
export const GEO: GeoConstants = {
  ...(beginConstants.geo as Omit<GeoConstants, "frameConcreteM3PerStorey">),
  frameConcreteM3PerStorey: (perimeterM, wallHeightM) => perimeterM * 0.09 * wallHeightM, // approx column+beam concrete volume per storey
};

// Scales a template's geometry to a different footprint size, for the
// "Building Size" control on the template picker (HOMES Pro+ only —
// see boqAccess.ts's canEditSqm). footprintSqm and other *area*
// quantities (windowsSqm, externalWorksSqm) scale linearly with the
// requested area; *linear* dimensions (perimeterM, partitionWallM)
// scale with sqrt(area ratio), since a similarly-shaped floor plan's
// perimeter grows slower than its area. Room/fixture counts (doors,
// bathrooms, kitchens, storeys, units, staircase) and roof
// pitch/overhang/materials stay fixed — those are design choices, not
// something implied by floor area alone, so resizing shouldn't
// silently add or remove a bathroom.
// Templates with no `geometry` (T10, the fence-only template) have
// nothing to scale and are returned unchanged.
export function scaleTemplateGeometry(
  template: BuildingTemplate,
  targetFootprintSqm: number,
): BuildingTemplate {
  const g = template.geometry;
  if (!g || !Number.isFinite(targetFootprintSqm) || targetFootprintSqm <= 0) return template;
  if (targetFootprintSqm === g.footprintSqm) return template;

  const areaRatio = targetFootprintSqm / g.footprintSqm;
  const linearRatio = Math.sqrt(areaRatio);
  const round1 = (n: number) => Math.round(n * 10) / 10;

  return {
    ...template,
    size: `${Math.round(targetFootprintSqm)} sqm`,
    geometry: {
      ...g,
      footprintSqm: targetFootprintSqm,
      perimeterM: round1(g.perimeterM * linearRatio),
      partitionWallM: round1(g.partitionWallM * linearRatio),
      windowsSqm: round1(g.windowsSqm * areaRatio),
      externalWorksSqm: round1(g.externalWorksSqm * areaRatio),
      geometrySource: "template",
    },
  };
}

// Derives every intermediate physical quantity used by materialQty()/labourDays()
// from a template's `geometry`. Computed once per template per render (memoised
// by the caller), not per material line.
export function computeDerivedGeometry(g: TemplateGeometry): DerivedGeometry {
  const {
    footprintSqm, storeys, units, perimeterM, partitionWallM, wallHeightM,
    roofPitchDeg, roofOverhangM, roofStructure, roofCovering,
    doors, windowsSqm, bathrooms, kitchens, hasStaircase, externalWorksSqm,
  } = g;

  // --- Substructure ---
  const trenchVolumeM3 = perimeterM * GEO.trenchWidthM * GEO.trenchDepthM;
  const footingConcreteM3 = trenchVolumeM3 * GEO.footingFraction;
  const hardcoreM3 = footprintSqm * GEO.hardcoreThicknessM;
  const blindingM3 = footprintSqm * GEO.blindingThicknessM;

  // --- Superstructure ---
  const grossWallAreaM2 = (perimeterM + partitionWallM) * wallHeightM * storeys;
  const avgDoorAreaM2 = 1.9; // ~2.1m x 0.9m standard door leaf
  const netWallAreaM2 = Math.max(0, grossWallAreaM2 - doors * avgDoorAreaM2 - windowsSqm);
  const exteriorWallShare = perimeterM / (perimeterM + partitionWallM || perimeterM);
  const exteriorWallAreaM2 = netWallAreaM2 * exteriorWallShare;
  const partitionWallAreaM2 = netWallAreaM2 * (1 - exteriorWallShare);

  const frameConcreteM3 = GEO.frameConcreteM3PerStorey(perimeterM, wallHeightM) * (GEO.groundFloorFrameFactor + Math.max(0, storeys - 1));
  const structuralConcreteM3 = footingConcreteM3 + frameConcreteM3;

  const rebarMassKg =
    footingConcreteM3 * GEO.steelKgPerM3Footing +
    frameConcreteM3 * GEO.steelKgPerM3Frame;

  const slabAreaM2 = storeys > 1 ? footprintSqm * (storeys - 1) : 0; // suspended slab(s), ground floor uses hardcore+DPM instead

  // --- Roof ---
  const coveredRoofAreaM2 =
    footprintSqm / Math.cos((roofPitchDeg * Math.PI) / 180) + perimeterM * roofOverhangM;

  // --- Fixtures (fixed counts, not area-driven) ---
  const distributionBoards = units; // one DB per dwelling unit, not one per building regardless of size
  const wcSets = bathrooms;
  const shower = bathrooms;
  const kitchenSinks = kitchens;

  // --- Finishes ---
  const totalFloorAreaM2 = footprintSqm * storeys;
  const wallTileAreaM2 = bathrooms * GEO.wallTileSqmPerBathroom + kitchens * GEO.wallTileSqmPerKitchen;
  const points = Math.round(totalFloorAreaM2 * GEO.pointsPerSqm);

  return {
    footprintSqm, trenchVolumeM3, footingConcreteM3, hardcoreM3, blindingM3,
    grossWallAreaM2, netWallAreaM2, exteriorWallAreaM2, partitionWallAreaM2,
    structuralConcreteM3, frameConcreteM3, rebarMassKg, slabAreaM2,
    coveredRoofAreaM2, roofStructure, roofCovering,
    distributionBoards, wcSets, shower, kitchenSinks,
    totalFloorAreaM2, wallTileAreaM2, points,
    doors, windowsSqm, hasStaircase, externalWorksSqm, storeys, units,
  };
}

export function fenceQty(itemId: string, fence: FenceGeometry): number {
  const { runLengthM, fenceHeightM, pillarSpacingM, gateWidthM, gateHeightM } = fence;
  const wallAreaM2 = runLengthM * fenceHeightM;
  const pillarCount = Math.round(runLengthM / pillarSpacingM) + 1;
  const table: Record<string, number> = {
    M01: Math.round(pillarCount * GEO.pillarConcreteM3 * GEO.cementBagsPerM3_1_2_4), // pillar concrete cement
    M03: Math.round(pillarCount * GEO.pillarConcreteM3 * GEO.sandM3PerM3_1_2_4 * 10) / 10,
    M02: Math.round(pillarCount * GEO.pillarConcreteM3 * GEO.graniteM3PerM3_1_2_4 * 10) / 10,
    M07: Math.round(wallAreaM2 * GEO.fenceBlocksPerSqm),
    M09: Math.round((pillarCount * GEO.pillarSteelKg) / GEO.rebarKgPerM.M09 / GEO.rebarLenM),
    M14: Math.round(pillarCount * GEO.pillarSteelKg * GEO.bindingWireRatio),
    M30: gateWidthM * gateHeightM,
  };
  return table[itemId] || 0;
}

// Fixed plumbing/electrical fixture counts for the core house templates,
// overriding the geometry-derived formulas below for these items only.
// Keyed by template id: T03=2-Bed, T01=3-Bed, T02=4-Bed, T07=5-Bed, T06=Terrace.
const FIXTURE_QTY_OVERRIDES: Record<string, Record<string, number>> = {
  T03: { M39: 3, M40: 2, M42: 22, M43: 6, M44: 34, M45: 1 },  // 2-Bed
  T01: { M39: 4, M40: 3, M42: 28, M43: 8, M44: 40, M45: 1 },  // 3-Bed
  T02: { M39: 5, M40: 4, M42: 39, M43: 15, M44: 62, M45: 2 }, // 4-Bed
  T07: { M39: 7, M40: 6, M42: 53, M43: 20, M44: 78, M45: 4 }, // 5-Bed
  T06: { M39: 5, M40: 4, M42: 39, M43: 15, M44: 62, M45: 2 }, // Terrace
};

// Rebar size mix (M09 Y8 ... M13 Y20) as a fraction of total rebarMassKg,
// per building template. GEO.rebarSizeSplit (begin.json) is the baseline
// mix used by every template not listed here. Two building-scale
// overrides on top of that baseline:
//  - 2-Bed (T03) and 3-Bed (T01): small, lightly-loaded frames don't call
//    for Y16/Y20 (M12/M13) — that mass is redistributed proportionally
//    across Y8/Y10/Y12 (M09/M10/M11) so total rebar tonnage is unchanged.
//  - 4-Bed (T02), 5-Bed (T07) and Terrace (T06): larger frames are sized
//    off Y10 and up, so Y8 (M09) drops out — redistributed proportionally
//    across Y10/Y12/Y16/Y20 (M10/M11/M12/M13).
// Keyed by template id so a template with no override just falls back to
// GEO.rebarSizeSplit unchanged.
function redistribute(baseline: Record<string, number>, zeroOut: string[]): Record<string, number> {
  const removed = zeroOut.reduce((s, id) => s + (baseline[id] ?? 0), 0);
  const remainingIds = Object.keys(baseline).filter((id) => !zeroOut.includes(id));
  const remainingSum = remainingIds.reduce((s, id) => s + baseline[id], 0);
  const out: Record<string, number> = {};
  zeroOut.forEach((id) => (out[id] = 0));
  remainingIds.forEach((id) => {
    out[id] = remainingSum > 0 ? baseline[id] + (baseline[id] / remainingSum) * removed : baseline[id];
  });
  return out;
}

let rebarSizeSplitCache: Record<string, Record<string, number>> | null = null;
export function rebarSizeSplitForTemplate(templateId: string): Record<string, number> {
  if (!rebarSizeSplitCache) {
    const baseline = GEO.rebarSizeSplit;
    rebarSizeSplitCache = {
      T03: redistribute(baseline, ["M12", "M13"]), // 2-Bed
      T01: redistribute(baseline, ["M12", "M13"]), // 3-Bed
      T02: redistribute(baseline, ["M09"]), // 4-Bed
      T07: redistribute(baseline, ["M09"]), // 5-Bed
      T06: redistribute(baseline, ["M09"]), // Terrace
    };
  }
  return rebarSizeSplitCache[templateId] ?? GEO.rebarSizeSplit;
}

// Procurement Buffer slider default, per building template — shown as the
// starting value on the BoQ step when a template is first selected (see
// BoQNigeria.tsx's template picker onClick). 2-Bed/3-Bed ship small enough
// deliveries (single trips of cement/sand/granite) that the under-weight/
// under-volume delivery shortfall this buffer covers is negligible; larger
// builds default to 5%. The 1-Bed mini flat (T04) is smaller still, so it
// defaults to 0 too. Templates not listed here (T05/T08/T09/T10) keep
// the field's own default (5).
export const PROCUREMENT_BUFFER_DEFAULT_BY_TEMPLATE: Record<string, number> = {
  T04: 0, // 1-Bed Mini Flat
  T03: 0, // 2-Bed
  T01: 0, // 3-Bed
  T02: 5, // 4-Bed
  T07: 5, // 5-Bed
  T06: 5, // Terrace
};

// Public entry point: quantity of `itemId` for `template`, geometry-derived.
export function materialQtyRaw(itemId: string, template: BuildingTemplate): number {

  // Fence-only template (T10) has `fence` instead of `geometry`; price it
  // from the fence takeoff rather than the building geometry.
  if (template.fence) return fenceQty(itemId, template.fence);

  const override = FIXTURE_QTY_OVERRIDES[template.id]?.[itemId];
  if (override !== undefined) return override;

  const d = computeDerivedGeometry(template.geometry as TemplateGeometry);

  switch (itemId) {
    // --- Cement, sand, granite: substructure + blockwork mortar ---
    case "M01": { // cement, bags
      const structural = d.structuralConcreteM3 * GEO.cementBagsPerM3_1_2_4;
      const blinding = d.blindingM3 * GEO.cementBagsPerM3_1_3_6;
      const mortar = d.netWallAreaM2 * GEO.mortarM3PerSqmWall * GEO.cementBagsPerM3Mortar;
      const screed = d.totalFloorAreaM2 * GEO.screedThicknessM * GEO.cementBagsPerM3Screed;
      return Math.round(structural + blinding + mortar + screed);
    }
    case "M02": // granite, ton (approx 1.5 ton/m3)
      return Math.round(d.structuralConcreteM3 * GEO.graniteM3PerM3_1_2_4 * 1.5 * 10) / 10;
    case "M03": // sharp sand, ton (concrete + mortar sand, approx 1.6 ton/m3)
      return Math.round((d.structuralConcreteM3 * GEO.sandM3PerM3_1_2_4 + d.netWallAreaM2 * GEO.mortarM3PerSqmWall) * 1.6 * 10) / 10;
    case "M04": // plaster/building sand, ton — finishes-stage plastering/screed sand
      return Math.round(d.totalFloorAreaM2 * 0.02 * 1.6 * 10) / 10;

    case "M05": // laterite, trips
      return Math.ceil((d.hardcoreM3 * 0.3) / GEO.lateriteM3PerTrip);
    case "M06": // hardcore filling, trips
      return Math.ceil((d.hardcoreM3 * 0.7) / GEO.hardcoreM3PerTrip);

    case "M07": // 9" blocks — exterior walls
      return Math.round(d.exteriorWallAreaM2 * GEO.blocksPerSqm9in);
    case "M08": // 6" blocks — partition walls
      return Math.round(d.partitionWallAreaM2 * GEO.blocksPerSqm6in);

    case "M09": case "M10": case "M11": case "M12": case "M13": { // rebar, 12m lengths, by size
      const split = rebarSizeSplitForTemplate(template.id);
      const massKg = d.rebarMassKg * split[itemId];
      const lenM = massKg / GEO.rebarKgPerM[itemId];
      return Math.round(lenM / GEO.rebarLenM);
    }
    case "M14": // binding wire, kg
      return Math.round(d.rebarMassKg * GEO.bindingWireRatio);
    case "M15": // BRC mesh, sheets — ground floor slab crack control
      return Math.round(d.totalFloorAreaM2 / GEO.brcSheetCoverageM2 / d.storeys); // ground floor only, not every storey

    case "M16": { // marine board plywood — footing + frame formwork, structural share
      const footingFormworkM2 = perimeterFormwork(template) * GEO.formworkFootingHeightM;
      const frameFormworkM2 = d.frameConcreteM3 * GEO.formworkM2PerM3Frame;
      return Math.round(((footingFormworkM2 + frameFormworkM2) * 0.6) / GEO.formworkBoardCoverageM2);
    }
    case "M17": { // hard plywood — remaining formwork share
      const footingFormworkM2 = perimeterFormwork(template) * GEO.formworkFootingHeightM;
      const frameFormworkM2 = d.frameConcreteM3 * GEO.formworkM2PerM3Frame;
      return Math.round(((footingFormworkM2 + frameFormworkM2) * 0.4) / GEO.formworkBoardCoverageM2);
    }
    case "M18": // MDF/HDF board — ceiling boards, not formwork
      return Math.round((d.totalFloorAreaM2 * 0.15) / GEO.formworkBoardCoverageM2); // secondary ceiling detail allowance

    case "M19": // softwood timber, 12ft lengths — roof structure (timber only)
      return d.roofStructure === "timber" ? Math.round(d.coveredRoofAreaM2 * GEO.timberLenPerSqmSoftwood) : 0;
    case "M20": // hardwood timber, 12ft lengths — roof structure (timber only)
      return d.roofStructure === "timber" ? Math.round(d.coveredRoofAreaM2 * GEO.timberLenPerSqmHardwood) : 0;

    case "M21": // aluminium roofing sheet, sqm
      return d.roofCovering === "aluminium" ? Math.round(d.coveredRoofAreaM2) : 0;
    case "M22": // stone-coated/tile sheet, sqm
      return d.roofCovering === "tile" ? Math.round(d.coveredRoofAreaM2) : 0;
    case "M23": // steel roof truss, sqm covered
      return d.roofStructure === "steel" ? Math.round(d.coveredRoofAreaM2) : 0;

    case "M24": case "M25": case "M26": // doors, units, split flush/panel/armoured
      return Math.round(d.doors * GEO.doorRatio[itemId]);

    case "M27": case "M28": // windows, sqm, split sliding/casement
      return Math.round(d.windowsSqm * GEO.windowRatio[itemId]);
    case "M29": // burglary proofing, sqm — covers the full window area, not a split of it
      return Math.round(d.windowsSqm);
    case "M30": // metal gate, sqm — plot access gate, not geometry-scaled with building size
      return GEO.gateAreaSqmDefault;

    case "M31": // floor tiles, sqm — total floor area across all storeys
      return Math.round(d.totalFloorAreaM2);
    case "M32": // wall tiles, sqm — bathrooms + kitchen, not whole-building wall area
      return Math.round(d.wallTileAreaM2);
    case "M33": // screed, sqm — under tiled floor area
      return Math.round(d.totalFloorAreaM2);
    case "M34": // POP ceiling, sqm — per floor
      return Math.round(d.totalFloorAreaM2);
    case "M35": // suspended ceiling board, sqm — not used by default templates
      return 0;

    case "M36": // emulsion paint, 20L drums — internal, both wall faces, 2 coats
      return Math.round((d.netWallAreaM2 * GEO.emulsionCoats) / GEO.paintCoverageSqmPerDrumPerCoat * 10) / 10;
    case "M37": // primer, drums
      return Math.round((d.netWallAreaM2 * GEO.primerCoats) / GEO.paintCoverageSqmPerDrumPerCoat * 10) / 10;
    case "M38": // external textcoat, drums — exterior wall face only
      return Math.round((d.exteriorWallAreaM2 * GEO.textcoatCoats) / GEO.paintCoverageSqmPerDrumPerCoat * 10) / 10;

    case "M39": return d.wcSets;                 // WC set
    case "M40": return d.shower;             // shower
    case "M41": return d.kitchenSinks;           // kitchen sink
    case "M42": // PVC pipes, 3m lengths
      return Math.round((d.wcSets + d.kitchenSinks) * GEO.pipeLengthsPerFixtureGroup);

    case "M43": // wiring cable, 100m coils
      return Math.round((d.points * GEO.cablePerPointM) / 100 * 10) / 10;
    case "M44": return d.points;                 // sockets/switches, units
    case "M45": return d.distributionBoards;     // distribution boards — 1 per dwelling unit

    case "M46": { // nails, kg — proportional to timber + formwork usage
      const timberLen = (d.roofStructure === "timber")
        ? Math.round(d.coveredRoofAreaM2 * GEO.timberLenPerSqmSoftwood) + Math.round(d.coveredRoofAreaM2 * GEO.timberLenPerSqmHardwood)
        : 0;
      const formworkM2 = perimeterFormwork(template) * GEO.formworkFootingHeightM + d.frameConcreteM3 * GEO.formworkM2PerM3Frame;
      return Math.round((timberLen * GEO.nailKgPerTimberLength + formworkM2 * GEO.nailKgPerFormworkSqm) * 10) / 10;
    }
    case "M47": // waterproofing compound, drums — roof + foundation allowance
      return Math.round((d.coveredRoofAreaM2 / GEO.roofWaterproofCoverageSqm) * 10) / 10;
    case "M48": { // DPM roll — under ground floor slab (footprint, not total floor area across storeys)
      const groundFloorSqm = d.totalFloorAreaM2 / d.storeys;
      return Math.ceil(groundFloorSqm / GEO.dpmCoverageSqm);
    }

    default:
      return 0;
  }
}

// ---------------------------------------------------------------------------
// MATERIAL COUNT ADJUSTMENT — flat +50% applied across every material line
// item in the elemental BoQ, EXCEPT the Fixtures & Fittings stage (doors,
// windows/security, plumbing allowance, electrical allowance — M24-M30,
// M39-M45). Fixtures are fixed-count items (1 WC per bathroom, 1 door per
// opening) rather than a takeoff quantity with buffer room, so they're left
// untouched. Derived from MATERIAL_STAGE_SPLIT rather than hardcoded, so it
// stays correct if the stage allocation ever changes.
//
// This sits on top of the geometry-derived quantity, before wastage/
// procurement-buffer/logistics are applied in materialRows — i.e. it
// inflates the base takeoff quantity itself, not just its cost.
// ---------------------------------------------------------------------------
export const MATERIAL_QUANTITY_MULTIPLIER = 1.5;
export const FIXTURES_FITTINGS_STAGE_IDX = 3; // "Fixtures & Fittings" — 4th of the 6 core stages
export const FIXTURES_FITTINGS_MATERIAL_IDS: Set<string> = new Set(
  Object.keys(MATERIAL_STAGE_SPLIT).filter((id) => (MATERIAL_STAGE_SPLIT[id][FIXTURES_FITTINGS_STAGE_IDX] || 0) > 0)
);

export function materialQty(itemId: string, template: BuildingTemplate): number {
  const raw = materialQtyRaw(itemId, template);
  const scaled = FIXTURES_FITTINGS_MATERIAL_IDS.has(itemId) ? raw : raw * MATERIAL_QUANTITY_MULTIPLIER;
  return roundToPracticalUnit(scaled, MATERIALS_BY_ID.get(itemId)?.unit);
}

export function perimeterFormwork(template: BuildingTemplate): number {
  if (!template.geometry) return 0; // fence-only template: no building footing formwork
  return (template.geometry as TemplateGeometry).perimeterM;
}

// ---------------------------------------------------------------------------
// LABOUR — days tied to the measured quantities above (blocks laid, roof
// area, tiled area, fixture groups, points), not a flat template factor.
// Productivity constants are typical Nigerian site rates; tune per trade
// once real timesheets are available.
// ---------------------------------------------------------------------------
export interface ProductivityConstants {
  blocksPerMasonDay: number;
  plasterSqmPerMasonDay: number;
  rebarKgPerFixerDay: number;
  roofSqmPerCarpenterDay: number;
  formworkM3PerCarpenterDay: number;
  roofSqmPerErectorDay: number;
  fixtureGroupsPerPlumberDay: number;
  pipeLengthsPerPlumberDay: number;
  pointsPerElectricianDay: number;
  cableCoilsPerElectricianDay: number;
  wallSqmPerPainterDay: number;
  tileSqmPerTilerDay: number;
  labourerToSkilledRatio: number;
}

// Sourced from begin.json's `productivity` block (edited via
// /admin/constants), same pattern as GEO above — this used to be a
// separate hardcoded object here that silently ignored whatever was set
// in the admin config (e.g. fixtureGroupsPerPlumberDay was hardcoded to
// 1 regardless of the 0.75 configured in begin.json). Single source of
// truth now: edit begin.json to change any trade's productivity rate.
export const PRODUCTIVITY: ProductivityConstants = beginConstants.productivity as ProductivityConstants;

export function fenceLabourDays(tradeId: string, fence: FenceGeometry): number {
  const { runLengthM, fenceHeightM, pillarSpacingM } = fence;
  const wallAreaM2 = runLengthM * fenceHeightM;
  const blockCount = wallAreaM2 * GEO.fenceBlocksPerSqm;
  const pillarCount = Math.round(runLengthM / pillarSpacingM) + 1;
  const table: Record<string, number> = {
    L01: Math.round((blockCount / PRODUCTIVITY.blocksPerMasonDay) * 10) / 10,
    L02: Math.round(((pillarCount * GEO.pillarSteelKg) / PRODUCTIVITY.rebarKgPerFixerDay) * 10) / 10,
    L09: Math.round((blockCount / PRODUCTIVITY.blocksPerMasonDay) * PRODUCTIVITY.labourerToSkilledRatio * 10) / 10,
    L10: 0.3,
  };
  return table[tradeId] || 0;
}

export function labourDays(tradeId: string, template: BuildingTemplate): number {
  if (template.fence) return fenceLabourDays(tradeId, template.fence);

  const d = computeDerivedGeometry(template.geometry as TemplateGeometry);
  const blockCount = Math.round(d.exteriorWallAreaM2 * GEO.blocksPerSqm9in) + Math.round(d.partitionWallAreaM2 * GEO.blocksPerSqm6in);
  // Plaster days (mason trade, L01) — NEW. Every wall face gets one plaster
  // coat: exterior walls have an inside face AND an outside face; partition
  // walls are wholly indoors so both their faces are interior. This reuses
  // the exteriorWallAreaM2/partitionWallAreaM2 split the engine already
  // derives from geometry (perimeter vs partition length), rather than
  // reverse-deriving area from block count and applying a flat 75/25
  // interior/exterior guess — the geometry split already varies correctly
  // per template.
  const interiorPlasterAreaM2 = d.exteriorWallAreaM2 + d.partitionWallAreaM2 * 2;
  const exteriorPlasterAreaM2 = d.exteriorWallAreaM2;
  const interiorPlasterDays = interiorPlasterAreaM2 / PRODUCTIVITY.plasterSqmPerMasonDay;
  const exteriorPlasterDays = exteriorPlasterAreaM2 / PRODUCTIVITY.plasterSqmPerMasonDay;
  const tiledAreaM2 = d.totalFloorAreaM2 + d.wallTileAreaM2;
  const paintedAreaM2 = d.netWallAreaM2 * GEO.emulsionCoats * 0.5 + d.exteriorWallAreaM2; // rough internal+external combined area
  // Plumber days scale with the ACTUAL number of plumbing fixtures being
  // installed — WC + shower + kitchen sink — using the same
  // FIXTURE_QTY_OVERRIDES the materials BoQ uses for M39/M40/M41 (falling
  // back to the geometry-derived bathroom/kitchen counts for templates
  // without an override). Previously this only counted WC sets + kitchen
  // sinks from generic geometry (bathrooms/kitchens), which silently
  // ignored showers entirely and didn't match the fixture quantities shown
  // in the materials BoQ (e.g. 2-Bed shows 3 WC + 2 Shower + 1 Sink, not
  // the 1 WC + 1 Sink the old day-count was implicitly based on).
  const overrides = FIXTURE_QTY_OVERRIDES[template.id];
  const wcCount = overrides?.M39 ?? d.wcSets;
  const showerCount = overrides?.M40 ?? d.shower;
  const kitchenSinkCount = overrides?.M41 ?? d.kitchenSinks;
  const fixtureGroups = wcCount + showerCount + kitchenSinkCount;
  // Rough-in pipe-run quantity (M42), same source the materials BoQ uses.
  // This is now the PRIMARY driver of plumber days (see case "L05" below) —
  // fixtureGroups above is kept only because other code/tests may still
  // reference it, and because a future split of "rough-in vs final-fix"
  // days could reintroduce it as a secondary term.
  const pipeLengths = overrides?.M42
    ?? Math.round((d.wcSets + d.kitchenSinks) * GEO.pipeLengthsPerFixtureGroup);
  // Rough-in cable-run quantity (M43), same source the materials BoQ uses —
  // the electrician's missing rough-in driver, same category of gap as
  // pipeLengths was for the plumber (see case "L06" below).
  const cableCoils = overrides?.M43
    ?? Math.round((d.points * GEO.cablePerPointM) / 100 * 10) / 10;

  let days: number;
  switch (tradeId) {
    case "L01": // mason — block-laying + plastering (interior + exterior), using plasterSqmPerMasonDay (previously unused)
      days = blockCount / PRODUCTIVITY.blocksPerMasonDay + interiorPlasterDays + exteriorPlasterDays;
      break;
    case "L02": days = d.rebarMassKg / PRODUCTIVITY.rebarKgPerFixerDay; break;
    case "L03": { // carpenter — timber roof + minor shuttering
      // FIX: previously only counted roof area, even though its own
      // stage split (L03: [0,.3,.7,0,0,0]) allocates 30% of this trade's
      // time to Superstructure — i.e. formwork/shuttering for the RC
      // frame, a phase with its own quantity (frameConcreteM3) that was
      // never counted. UNCALIBRATED: formworkM3PerCarpenterDay is a
      // placeholder rate, not validated against known-good targets.
      const roofDays = d.roofStructure === "timber"
        ? d.coveredRoofAreaM2 / PRODUCTIVITY.roofSqmPerCarpenterDay
        : d.coveredRoofAreaM2 / PRODUCTIVITY.roofSqmPerCarpenterDay * 0.3;
      const formworkDays = d.frameConcreteM3 / PRODUCTIVITY.formworkM3PerCarpenterDay;
      days = roofDays + formworkDays;
      break;
    }
    case "L04": // steel erector — steel roof only
      days = d.roofStructure === "steel" ? d.coveredRoofAreaM2 / PRODUCTIVITY.roofSqmPerErectorDay : 0;
      break;
    case "L05":
      // FIX: previously drove plumber days off fixture-hookup count alone
      // (fixtureGroups / fixtureGroupsPerPlumberDay), which only modeled
      // final-fix time and ignored the rough-in pipework that
      // LABOUR_STAGE_SPLIT already documents as 45% of this trade's time.
      // Rough-in pipe-run quantity (M42) tracks the intended day-counts
      // far more closely than fixture count did — see engine/boqEngine.ts
      // history for the calibration against known-good day targets.
      // fixtureGroupsPerPlumberDay / fixtureGroups are kept above only as
      // a documented fallback/reference, not used in this calculation.
      days = pipeLengths / PRODUCTIVITY.pipeLengthsPerPlumberDay;
      break;
    case "L06": {
      // FIX: previously only counted final-fix termination (points),
      // ignoring the rough-in cable/conduit chasing its own stage split
      // (L06: [0,.5,0,.5,0,0]) says is half this trade's time. Same
      // category of gap as L05 (plumber) had. UNCALIBRATED:
      // cableCoilsPerElectricianDay is a placeholder rate, not validated
      // against known-good targets the way pipeLengthsPerPlumberDay was.
      const roughInDays = cableCoils / PRODUCTIVITY.cableCoilsPerElectricianDay;
      const terminationDays = d.points / PRODUCTIVITY.pointsPerElectricianDay;
      days = roughInDays + terminationDays;
      break;
    }
    case "L07": days = paintedAreaM2 / PRODUCTIVITY.wallSqmPerPainterDay; break;
    case "L08": days = tiledAreaM2 / PRODUCTIVITY.tileSqmPerTilerDay; break;
    case "L09": { // general labourer — ratio of total skilled trade days
      // FIX: previously omitted plumber/electrician/painter entirely from
      // skilledDays, even though LABOUR_STAGE_SPLIT.L09 allocates 10% of
      // labourer time to Fixtures & Fittings and 10% to Finishes
      // (External) — the stages those three trades actually occupy. A
      // 22-day plumbing job with zero labourer-support days behind it was
      // an internal contradiction, not a calibration choice — this fix
      // needs no external target numbers, unlike L03/L06 above.
      const skilledDays =
        blockCount / PRODUCTIVITY.blocksPerMasonDay + interiorPlasterDays + exteriorPlasterDays +
        d.rebarMassKg / PRODUCTIVITY.rebarKgPerFixerDay +
        d.coveredRoofAreaM2 / (d.roofStructure === "steel" ? PRODUCTIVITY.roofSqmPerErectorDay : PRODUCTIVITY.roofSqmPerCarpenterDay) +
        tiledAreaM2 / PRODUCTIVITY.tileSqmPerTilerDay +
        pipeLengths / PRODUCTIVITY.pipeLengthsPerPlumberDay +
        d.points / PRODUCTIVITY.pointsPerElectricianDay +
        paintedAreaM2 / PRODUCTIVITY.wallSqmPerPainterDay;
      days = skilledDays * PRODUCTIVITY.labourerToSkilledRatio;
      break;
    }
    case "L10": // supervisor — months on site, still a manual/time-based allowance (see spec section 4 note)
      days = Math.max(1, Math.round(d.totalFloorAreaM2 / 100));
      break;
    default: days = 0;
  }
  // Whole days (or whole months for the monthly-rate supervisor line) —
  // you book/pay a tradesperson for a full day, not "20.7 days", so round
  // up to the next whole unit rather than leaving one decimal place.
  return roundToPracticalUnit(days, LABOUR_BY_ID.get(tradeId)?.unit);
}

// ---------------------------------------------------------------------------
// SHARED UTILITIES — currency formatting, input validation, CSV escaping,
// and localStorage persistence for the current estimate.
// ---------------------------------------------------------------------------

export const fmt = (n: number): string => "\u20A6" + Math.round(n).toLocaleString("en-NG");

// Guards against negative, NaN, or blank input silently corrupting quantities.
export function parseNonNegative(value: string | number): number {
  if (value === "") return 0;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

// Escapes a value for safe placement in a CSV cell (handles commas, quotes, newlines).
export function csvCell(value: unknown): string {
  const text = String(value ?? "");
  if (/[",\n]/.test(text)) {
    return `"${text.replaceAll('"', '""')}"`;
  }
  return text;
}

export const STORAGE_KEY = "boq-nigeria-estimate-v1";

// Reads any saved estimate once at first render. Returns null if nothing
// saved, storage is unavailable (e.g. private browsing), or JSON is corrupt.
export function loadSavedEstimate(): SavedEstimate | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as SavedEstimate) : null;
  } catch {
    return null;
  }
}

export function saveEstimateToStorage(payload: Omit<SavedEstimate, "savedAt">): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...payload, savedAt: new Date().toISOString() }));
    return true;
  } catch {
    return false;
  }
}