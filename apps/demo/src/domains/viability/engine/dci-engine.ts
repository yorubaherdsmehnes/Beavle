// DCI compliance/massing engine. The RULE TABLES (districts, density, setbacks, parking, location mapping, FAR default)
// come from the HOMES+WaVES API (src/lib/domain-data fills them IN PLACE before any component renders). Only the computation lives here.
export interface District { id: string; name: string; primaryDensity: string }
export interface Setback { front: number; rear: number; side: number }
export interface DensityRule {
  districtId: string; density: string; landUse: string;
  maxPlotCoveragePct: number; maxFloors: number; basementAllowed: boolean; penthouseAllowed: boolean;
  confidence: string; farCeiling: number; setbackOverride?: Setback; sourceNote?: string;
}
export interface ParkingRule { buildingSubtype: string; spacesPerUnit: number }

export const DISTRICTS: District[] = [];
export const DENSITY_RULES: DensityRule[] = [];
export const SETBACK_RULES: Record<string, Setback> = {};
export const PARKING_RULES: ParkingRule[] = [];
export const LOCATION_TO_DISTRICT: Record<string, string> = {};
/** FAR ceiling used only when a district has no verified rule. Set from the API. */
export const dciConfig: { farCeilingDefault: number } = { farCeilingDefault: NaN };

// Return shape of computeGFA below. Exported so store.types.ts (DciResult)
// and any other consumer can reference the real type instead of a stale
// path to a "dci-compliance.constants" module that never existed.
export interface ComputeGFAResult {
  districtId: string;
  district: (typeof DISTRICTS)[number] | undefined;
  density: string;
  confidence: string;
  maxPlotCoveragePct: number;
  maxFootprintSqm: number;
  maxFloorsAllowed: number;
  floorsUsed: number;
  finalMaxGFA: number;
  openSpaceSqm: number;
  effectiveFAR: number;
  farCeiling: number;
  overFAR: boolean;
  setback: { front: number; rear: number; left: number; right: number };
  basementAllowed: boolean;
  penthouseAllowed: boolean;
  parkingSpacesRequired: number | undefined;
  complianceStatus: string;
  notes: string[];
}

export function computeGFA({ districtId, sizeSqm, proposedFloors, isCorner, cornerSide, buildingSubtype, unitCount }: {
  districtId: string; sizeSqm: number; proposedFloors: number; isCorner?: boolean;
  cornerSide?: "left" | "right"; buildingSubtype?: string; unitCount?: number;
}): ComputeGFAResult {
  const district = DISTRICTS.find((d) => d.id === districtId);
  const density = district?.primaryDensity ?? "Medium";
  const rule = DENSITY_RULES.find((r) => r.districtId === districtId && r.density === density);

  const notes: string[] = [];
  const maxPlotCoveragePct = rule?.maxPlotCoveragePct ?? 35;
  const maxFloorsAllowed = rule?.maxFloors ?? 2;
  const confidence = rule?.confidence ?? "no-rule";

  if (!rule) {
    notes.push(`No verified rule for this district/density combination, using conservative fallback (35% coverage, 2 floors).`);
  } else if (rule.sourceNote) {
    notes.push(rule.sourceNote);
  }

  const maxFootprintSqm = sizeSqm * (maxPlotCoveragePct / 100);
  const floorsUsed = Math.min(proposedFloors, maxFloorsAllowed);
  if (proposedFloors > maxFloorsAllowed) {
    notes.push(`Requested ${proposedFloors} floors exceeds the permitted maximum of ${maxFloorsAllowed}. Capped at ${maxFloorsAllowed}.`);
  }
  const finalMaxGFA = maxFootprintSqm * floorsUsed;
  const openSpaceSqm = sizeSqm - maxFootprintSqm;

  const setback = rule?.setbackOverride ?? SETBACK_RULES[density];
  // Nigerian setback tables give one "side" figure that's assumed equal on both
  // flanks for an interior plot. A corner plot only carries the extra-setback
  // premium on the side that actually faces the second street, not both —
  // so cornerSide picks which one gets the 1.5× uplift.
  const leftSetback  = (isCorner && cornerSide === "left")  ? setback.side * 1.5 : setback.side;
  const rightSetback = (isCorner && cornerSide === "right") ? setback.side * 1.5 : setback.side;

  const parkingRule = PARKING_RULES.find((p) => p.buildingSubtype === buildingSubtype);
  const parkingSpacesRequired = parkingRule ? Math.ceil(parkingRule.spacesPerUnit * (unitCount || 0)) : undefined;

  let complianceStatus = "Compliant";
  if (!rule) complianceStatus = "MinorIssues";
  if (proposedFloors > maxFloorsAllowed) complianceStatus = "MinorIssues";
  // A 1-floor overage and a 3x overage were previously given the identical
  // amber "MinorIssues" badge, NonCompliant existed in the type/style map
  // but nothing ever assigned it. Promote severe floor overages (more than
  // 50% over the permitted max) to the real non-compliant tier.
  const floorOverageRatio = maxFloorsAllowed > 0 ? proposedFloors / maxFloorsAllowed : 1;
  if (floorOverageRatio > 1.5) {
    complianceStatus = "NonCompliant";
    notes.push(`Requested ${proposedFloors} floors is more than 50% over the ${maxFloorsAllowed}-floor limit, this isn't a minor overage, expect real rejection risk rather than a routine variance.`);
  }

  const effectiveFAR = sizeSqm > 0 ? finalMaxGFA / sizeSqm : 0;
  const farCeiling = rule?.farCeiling ?? dciConfig.farCeilingDefault;
  const overFAR = effectiveFAR > farCeiling;
  if (overFAR) {
    notes.push(`Effective FAR (${effectiveFAR.toFixed(2)}) exceeds the ${farCeiling.toFixed(1)} ceiling used as a baseline here. Confirm this site has an approved variance.`);
    if (effectiveFAR > farCeiling * 1.5) {
      complianceStatus = "NonCompliant";
      notes.push(`Effective FAR is more than 50% over the ${farCeiling.toFixed(1)} ceiling, a variance at this scale is unlikely to be routine.`);
    } else {
      complianceStatus = complianceStatus === "Compliant" ? "MinorIssues" : complianceStatus;
    }
  }

  return {
    districtId, district, density, confidence,
    maxPlotCoveragePct, maxFootprintSqm, maxFloorsAllowed, floorsUsed,
    finalMaxGFA, openSpaceSqm, effectiveFAR, farCeiling, overFAR,
    setback: { front: setback.front, rear: setback.rear, left: leftSetback, right: rightSetback },
    basementAllowed: rule?.basementAllowed ?? false,
    penthouseAllowed: rule?.penthouseAllowed ?? false,
    parkingSpacesRequired, complianceStatus, notes,
  };
}

export const STATUS_STYLES: Record<string, { label: string; color: string; bg: string }> = {
  Compliant:    { label: "COMPLIANT",     color: "var(--color-wave-green)", bg: "rgba(76,154,106,0.12)" },
  MinorIssues:  { label: "MINOR ISSUES",  color: "var(--color-wave-amber)", bg: "rgba(212,165,68,0.12)" },
  NonCompliant: { label: "NON-COMPLIANT", color: "var(--color-wave-red)", bg: "rgba(194,85,74,0.12)" },
};

export const CONFIDENCE_STYLES: Record<string, { label: string; color: string }> = {
  "district-estimate":   { label: "District estimate",  color: "var(--color-wave-blue)" },
  "setback-verified":    { label: "Setback verified",   color: "var(--color-wave-green)" },
  "unverified-estimate": { label: "Unverified estimate",color: "var(--color-wave-amber)" },
  "no-rule":             { label: "No rule found",      color: "var(--color-wave-red)" },
};
