// Display-side helpers only (how a quantity is shown and typed). The pricing and quantity model lives in the API.

/** Naira amount for display. */
export const fmt = (n: number): string => "₦" + Math.round(n).toLocaleString("en-NG");

/** Guards against negative, NaN, or blank input. */
export function parseNonNegative(value: string | number): number {
  if (value === "") return 0;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

/** Materials are bought in whole units; aggregates by the half-ton and small hardware by 5 kg. */
export function practicalRoundStep(unit?: string): number {
  if (unit === "ton") return 0.5;
  if (unit === "kg") return 5;
  return 1;
}

/** Rounds a quantity UP to a unit you could actually order. */
export function roundToPracticalUnit(qty: number, unit?: string): number {
  if (!isFinite(qty) || qty <= 0) return 0;
  const step = practicalRoundStep(unit);
  const stepped = Math.ceil((qty - 1e-9) / step) * step;
  return Math.round(stepped * 100) / 100;
}
