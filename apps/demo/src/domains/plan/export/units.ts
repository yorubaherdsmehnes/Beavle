export type Unit = "m" | "ft";
export const FT_PER_M = 3.28084;
export const FT2_PER_M2 = 10.7639;

export const unitOf = (g?: { unit?: Unit } | null): Unit => (g?.unit === "ft" ? "ft" : "m");

export const lenText = (m: number, unit: Unit = "m", dp = 2) => `${(unit === "ft" ? m * FT_PER_M : m).toFixed(dp)} ${unit}`;

export function plotDims(w: number, d: number, dp = 1, unit: Unit = "m"): string {
  const m = `${w.toFixed(dp)} × ${d.toFixed(dp)} m`, ft = `${(w * FT_PER_M).toFixed(dp)} × ${(d * FT_PER_M).toFixed(dp)} ft`;
  return unit === "ft" ? `${ft} (${m})` : `${m} (${ft})`;
}

export function plotArea(w: number, d: number, dp = 0, unit: Unit = "m"): string {
  const a = w * d, m2 = `${a.toFixed(dp)} m²`, ft2 = `${Math.round(a * FT2_PER_M2).toLocaleString("en-US")} ft²`;
  return unit === "ft" ? `${ft2} (${m2})` : `${m2} (${ft2})`;
}
