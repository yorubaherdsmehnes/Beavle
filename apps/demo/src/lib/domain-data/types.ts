// Raw shapes served by the HOMES+WaVES API that this app consumes.
export interface DomainData {
  reference: {
    BUILD_STANDARDS: Record<string, any>; MARKET_SEGMENTS: Record<string, any>; BUILDING_CATEGORIES: Record<string, any>;
    LOCATIONS: Record<string, any>; ENCLAVE_NEARNESS: number;
    EFFICIENCY_RATIOS_MACRO: Record<string, any>; EFFICIENCY_RATIOS_UNIT: Record<string, any>;
  };
  dci: {
    DISTRICTS: any[]; DENSITY_RULES: any[]; SETBACK_RULES: Record<string, any>; PARKING_RULES: any[];
    LOCATION_TO_DISTRICT: Record<string, string>; FAR_CEILING_DEFAULT: number;
  };
  ncid: any[];
  fetchedAt: number;
}
export type DomainErrorCode = "not_configured" | "unreachable" | "invalid";
export class DomainDataError extends Error {
  constructor(public code: DomainErrorCode, message: string) { super(message); this.name = "DomainDataError"; }
}
