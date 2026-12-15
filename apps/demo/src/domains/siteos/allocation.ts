/**
 * Largest-remainder allocation of a whole-kobo total across weights, so the parts always add up
 * to the total exactly. Uses BigInt so large totals cannot lose precision.
 * Ties go to the earlier position. Zero total weight spreads evenly. Mirrors the database function.
 */
export function allocateLargestRemainder(total: number, weights: number[]): number[] {
  if (!Number.isSafeInteger(total) || total < 0) throw new Error('Total must be whole kobo, zero or more.');
  if (weights.length === 0) throw new Error('At least one stage is needed.');
  if (weights.some((w) => !Number.isSafeInteger(w) || w < 0)) throw new Error('Weights must be whole numbers, zero or more.');

  const sum = weights.reduce((a, b) => a + BigInt(b), 0n);
  const even = sum === 0n;
  const w = even ? weights.map(() => 1n) : weights.map((x) => BigInt(x));
  const den = even ? BigInt(weights.length) : sum;
  const t = BigInt(total);

  const rows = w.map((wi, i) => ({ i, floor: (t * wi) / den, rem: (t * wi) % den }));
  let leftover = t - rows.reduce((a, r) => a + r.floor, 0n);
  const order = [...rows].sort((a, b) => (a.rem === b.rem ? a.i - b.i : a.rem > b.rem ? -1 : 1));
  const bonus = new Set<number>();
  for (const r of order) {
    if (leftover <= 0n) break;
    bonus.add(r.i);
    leftover -= 1n;
  }
  return rows.map((r) => Number(r.floor + (bonus.has(r.i) ? 1n : 0n)));
}
