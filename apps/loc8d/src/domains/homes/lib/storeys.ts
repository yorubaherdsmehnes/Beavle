// How many floors a budget buys, in words. Display text only; the API sends the numbers.
export interface StoreysResult {
  value: number;
  capped: boolean;
  cappedBy: "budget" | "legalHeight" | null;
  maxFloors: number;
}

/** Renders a StoreysResult as a short narrator-ready phrase. */
export function describeStoreys(storeys: StoreysResult): string {
  const storeyWord = storeys.value === 1 ? "storey" : "storeys";
  if (storeys.cappedBy === "legalHeight") {
    return `${storeys.value} ${storeyWord} (capped by the ${storeys.maxFloors}-storey legal height limit, not by budget)`;
  }
  if (storeys.cappedBy === "budget") {
    return `less than 1 storey — budget doesn't cover a full floor plate at this district's build cost`;
  }
  return `${storeys.value} ${storeyWord} buildable from this budget`;
}
