// Same API snapshot as Homes; Lite only keeps the locations and indicators.
import { NCID_DATA, NCID_INDICATORS } from "@/domains/homes/lib/data";
import type { DomainData } from "./types";

export function hydrateDomainData(d: DomainData): void {
  Object.assign(NCID_DATA, d.reference.LOCATIONS);
  NCID_INDICATORS.splice(0, NCID_INDICATORS.length, ...d.ncid);
}
