// Fetch + validate the HOMES+WaVES API data. Anything missing/malformed/unreachable -> DomainDataError.
// There is deliberately NO bundled fallback copy in this app.
import { DomainDataError, type DomainData } from "./types";

export interface FetchOptions {
  baseUrl: string; apiKey?: string; timeoutMs?: number; fetchImpl?: typeof fetch;
  init?: RequestInit & { next?: { revalidate?: number | false } };
}
const API_VERSION = "1";
const isObj = (v: unknown): v is Record<string, any> => !!v && typeof v === "object" && !Array.isArray(v);
const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const str = (v: unknown): v is string => typeof v === "string";
const bad = (m: string): never => { throw new DomainDataError("invalid", `HOMES+WaVES API returned invalid data: ${m}`); };
const nonEmptyObj = (v: any, w: string) => (isObj(v) && Object.keys(v).length > 0 ? v : bad(`${w} missing or empty`));
const nonEmptyArr = (v: any, w: string) => (Array.isArray(v) && v.length > 0 ? v : bad(`${w} missing or empty`));

async function getData(base: string, path: string, o: FetchOptions): Promise<unknown> {
  const f = o.fetchImpl ?? fetch;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), o.timeoutMs ?? 12000); // generous: a sleeping API can take several seconds to wake
  try {
    const res = await f(`${base.replace(/\/$/, "")}${path}`, {
      ...o.init, signal: ctl.signal,
      headers: { Accept: "application/json", ...(o.apiKey ? { "x-api-key": o.apiKey } : {}) },
    });
    if (!res.ok) throw new DomainDataError("unreachable", `${path} -> HTTP ${res.status}`);
    const body = await res.json().catch(() => bad(`${path} is not JSON`));
    if (!isObj(body) || !("data" in body)) return bad(`${path} has no data envelope`);
    if (body.version !== API_VERSION) return bad(`${path} is API version ${String(body.version)}, expected ${API_VERSION}`);
    return body.data;
  } catch (e: any) {
    if (e instanceof DomainDataError) throw e;
    throw new DomainDataError("unreachable", e?.name === "AbortError" ? `${path} timed out` : `${path} -> ${String(e?.message ?? e)}`);
  } finally { clearTimeout(timer); }
}

export function parseDomainData(raw: { reference: any; dci: any; ncid: any }, now = Date.now()): DomainData {
  const r = raw.reference, d = raw.dci;
  if (!isObj(r)) bad("viability/reference is not an object");
  for (const k of ["BUILD_STANDARDS", "MARKET_SEGMENTS", "BUILDING_CATEGORIES", "LOCATIONS", "EFFICIENCY_RATIOS_MACRO", "EFFICIENCY_RATIOS_UNIT"]) nonEmptyObj(r[k], k);
  if (!num(r.ENCLAVE_NEARNESS)) bad("ENCLAVE_NEARNESS not a number");
  for (const [k, s] of Object.entries<any>(r.BUILD_STANDARDS)) if (!isObj(s) || !str(s.label) || !num(s.lo) || !num(s.mid) || !num(s.hi)) bad(`BUILD_STANDARDS.${k} malformed`);
  for (const [k, s] of Object.entries<any>(r.MARKET_SEGMENTS)) if (!isObj(s) || !str(s.label) || !num(s.saleLo) || !num(s.saleMid) || !num(s.saleHi) || !num(s.rentSqmYr)) bad(`MARKET_SEGMENTS.${k} malformed`);
  for (const [k, c] of Object.entries<any>(r.BUILDING_CATEGORIES)) if (!isObj(c) || !str(c.label)) bad(`BUILDING_CATEGORIES.${k} malformed`);
  for (const [k, l] of Object.entries<any>(r.LOCATIONS))
    if (!isObj(l) || !str(l.name) || !str(l.city) || !num(l.saleSqmLo) || !num(l.saleSqmMid) || !num(l.saleSqmHi) || !num(l.buildMult) || !num(l.priceGrowth) || !str(l.absorption)
      || !Array.isArray(l.rentYield) || l.rentYield.length !== 2 || !l.rentYield.every(num)) bad(`LOCATIONS.${k} malformed`);
  for (const [k, e] of Object.entries<any>(r.EFFICIENCY_RATIOS_MACRO)) if (!isObj(e) || !num(e.conservative) || !num(e.base) || !num(e.optimistic)) bad(`EFFICIENCY_RATIOS_MACRO.${k} malformed`);
  for (const [k, e] of Object.entries<any>(r.EFFICIENCY_RATIOS_UNIT)) if (!isObj(e) || !num(e.rangeMin) || !num(e.rangeMax)) bad(`EFFICIENCY_RATIOS_UNIT.${k} malformed`);

  if (!isObj(d)) bad("dci/rules is not an object");
  nonEmptyArr(d.DISTRICTS, "DISTRICTS"); nonEmptyArr(d.DENSITY_RULES, "DENSITY_RULES"); nonEmptyArr(d.PARKING_RULES, "PARKING_RULES");
  nonEmptyObj(d.SETBACK_RULES, "SETBACK_RULES"); nonEmptyObj(d.LOCATION_TO_DISTRICT, "LOCATION_TO_DISTRICT");
  if (!num(d.FAR_CEILING_DEFAULT)) bad("FAR_CEILING_DEFAULT not a number");
  for (const x of d.DISTRICTS) if (!isObj(x) || !str(x.id) || !str(x.name) || !str(x.primaryDensity)) bad("DISTRICTS row malformed");
  const ids = new Set<string>(d.DISTRICTS.map((x: any) => x.id));
  for (const x of d.DENSITY_RULES)
    if (!isObj(x) || !str(x.districtId) || !ids.has(x.districtId) || !str(x.density) || !num(x.maxPlotCoveragePct) || !num(x.maxFloors) || !num(x.farCeiling)
      || typeof x.basementAllowed !== "boolean" || typeof x.penthouseAllowed !== "boolean") bad("DENSITY_RULES row malformed");
  for (const [k, s] of Object.entries<any>(d.SETBACK_RULES)) if (!isObj(s) || !num(s.front) || !num(s.rear) || !num(s.side)) bad(`SETBACK_RULES.${k} malformed`);
  for (const x of d.PARKING_RULES) if (!isObj(x) || !str(x.buildingSubtype) || !num(x.spacesPerUnit)) bad("PARKING_RULES row malformed");
  for (const [k, v] of Object.entries<any>(d.LOCATION_TO_DISTRICT)) if (!str(v) || !ids.has(v)) bad(`LOCATION_TO_DISTRICT.${k} -> unknown district`);

  const n = nonEmptyArr(raw.ncid, "ncid/indicators"); const seen = new Set<string>();
  for (const x of n) {
    if (!isObj(x) || !str(x.id) || !str(x.category) || !str(x.indicator) || !str(x.unit) || !num(x.nigeria) || !num(x.weight) || !num(x.confidence)) bad("ncid row malformed");
    if (seen.has(x.id)) bad(`ncid duplicate id ${x.id}`); seen.add(x.id);
  }
  return { reference: r as DomainData["reference"], dci: d as DomainData["dci"], ncid: n, fetchedAt: now };
}

export async function fetchDomainData(o: FetchOptions): Promise<DomainData> {
  if (!o.baseUrl) throw new DomainDataError("not_configured", "HOMES_WAVES_API_URL (or BEAVLE_API_URL) is not set");
  const [reference, dci, ncid] = await Promise.all([
    getData(o.baseUrl, "/viability/reference", o), getData(o.baseUrl, "/dci/rules", o), getData(o.baseUrl, "/ncid/indicators", o),
  ]);
  return parseDomainData({ reference, dci, ncid });
}
