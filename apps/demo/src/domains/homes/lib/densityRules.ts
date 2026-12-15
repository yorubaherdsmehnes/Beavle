// HOMES' "verified planning rules" (coverage % + max floors) for the 7 districts it can verify. Derived from the DCI rules
// served by the HOMES+WaVES API (LOCATION_TO_DISTRICT -> the district's primary-density rule), filled in place by
// src/lib/domain-data. Same 7 districts as before; the numbers come from the API instead of a hand-typed copy.
export interface HomesDensityRule { districtId: string; maxPlotCoveragePct: number; maxFloors: number }
export const HOMES_VERIFIED_DISTRICTS = ["guzape", "maitama", "asokoro", "kado", "wuye", "jabi", "kubwa"] as const;
export const DENSITY_RULES: HomesDensityRule[] = [];
