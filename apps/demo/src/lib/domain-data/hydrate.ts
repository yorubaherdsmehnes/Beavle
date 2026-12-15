// Fills the app's reference-data holders IN PLACE (same object identity, so every existing import keeps working) from
// the validated API data. Idempotent. Runs before any component that reads the data renders.
import { BUILD_STANDARDS, MARKET_SEGMENTS, BUILDING_CATEGORIES, EFFICIENCY_RATIOS_MACRO, EFFICIENCY_RATIOS_UNIT, setEnclaveNearness } from "@/data/benchmarks";
import { LOCATIONS } from "@/data/locations";
import { NCID_INDICATORS, ncidVersion } from "@/data/ncidIndicators";
import { DISTRICTS, DENSITY_RULES as DCI_DENSITY_RULES, SETBACK_RULES, PARKING_RULES, LOCATION_TO_DISTRICT, dciConfig } from "@/domains/viability/engine/dci-engine";
import { NCID_DATA } from "@/domains/homes/lib/ncidDistrictData";
import { HOMES_EXCLUDED_LOCATIONS } from "@/domains/homes/lib/ncidDistrictData";
import { DENSITY_RULES as HOMES_DENSITY_RULES, HOMES_VERIFIED_DISTRICTS } from "@/domains/homes/lib/densityRules";
import type { DomainData } from "./types";

const swapObject = (target: Record<string, any>, src: Record<string, any>) => { for (const k of Object.keys(target)) delete target[k]; Object.assign(target, src); };
const swapArray = (target: any[], src: any[]) => { target.splice(0, target.length, ...src); };

/** HOMES' verified (coverage %, max floors) rows: the primary-density DCI rule of the district each homes district maps to. */
export function deriveHomesDensityRules(dci: DomainData["dci"]) {
  const out: { districtId: string; maxPlotCoveragePct: number; maxFloors: number }[] = [];
  for (const id of HOMES_VERIFIED_DISTRICTS) {
    const dciId = dci.LOCATION_TO_DISTRICT[id];
    const district = dci.DISTRICTS.find((d) => d.id === dciId);
    const rule = district && dci.DENSITY_RULES.find((r) => r.districtId === dciId && r.density === district.primaryDensity);
    if (rule) out.push({ districtId: id, maxPlotCoveragePct: rule.maxPlotCoveragePct, maxFloors: rule.maxFloors });
  }
  return out;
}

let lastHydrated: DomainData | null = null;
export function hydrateDomainData(d: DomainData): void {
  if (lastHydrated === d) return; // same snapshot already applied (the provider re-renders often)
  swapObject(BUILD_STANDARDS, d.reference.BUILD_STANDARDS);
  swapObject(MARKET_SEGMENTS, d.reference.MARKET_SEGMENTS);
  swapObject(BUILDING_CATEGORIES, d.reference.BUILDING_CATEGORIES);
  swapObject(LOCATIONS, d.reference.LOCATIONS);
  swapObject(EFFICIENCY_RATIOS_MACRO, d.reference.EFFICIENCY_RATIOS_MACRO);
  swapObject(EFFICIENCY_RATIOS_UNIT, d.reference.EFFICIENCY_RATIOS_UNIT);
  setEnclaveNearness(d.reference.ENCLAVE_NEARNESS);
  swapArray(DISTRICTS, d.dci.DISTRICTS);
  swapArray(DCI_DENSITY_RULES, d.dci.DENSITY_RULES);
  swapObject(SETBACK_RULES, d.dci.SETBACK_RULES);
  swapArray(PARKING_RULES, d.dci.PARKING_RULES);
  swapObject(LOCATION_TO_DISTRICT, d.dci.LOCATION_TO_DISTRICT);
  dciConfig.farCeilingDefault = d.dci.FAR_CEILING_DEFAULT;
  swapObject(NCID_DATA, Object.fromEntries(Object.entries(d.reference.LOCATIONS).filter(([k]) => !HOMES_EXCLUDED_LOCATIONS.includes(k))));
  swapArray(NCID_INDICATORS, d.ncid);
  swapArray(HOMES_DENSITY_RULES, deriveHomesDensityRules(d.dci));
  ncidVersion.n++;
  lastHydrated = d;
}
