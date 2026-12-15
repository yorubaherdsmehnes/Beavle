import { describe, expect, it } from 'vitest';
import { allocateLargestRemainder } from '../allocation';

describe('largest-remainder allocation', () => {
  it('splits 10000 across three equal stages as 3334, 3333, 3333', () => {
    expect(allocateLargestRemainder(10000, [100000, 100000, 100000])).toEqual([3334, 3333, 3333]);
  });
  it('gives the extra kobo to the largest fractional remainder', () => {
    expect(allocateLargestRemainder(10, [1, 2, 3, 4])).toEqual([1, 2, 3, 4]);
    expect(allocateLargestRemainder(7, [1, 1, 5])).toEqual([1, 1, 5]);
    expect(allocateLargestRemainder(100, [1, 1, 1])).toEqual([34, 33, 33]);
  });
  it('spreads evenly when every weight is zero', () => {
    expect(allocateLargestRemainder(10, [0, 0, 0])).toEqual([4, 3, 3]);
  });
  it('always adds up to the total exactly', () => {
    let seed = 42;
    const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
    for (let n = 0; n < 500; n++) {
      const k = 1 + Math.floor(rnd() * 8);
      const weights = Array.from({ length: k }, () => Math.floor(rnd() * 5_000_000));
      const total = Math.floor(rnd() * 900_000_000_000);
      const parts = allocateLargestRemainder(total, weights);
      expect(parts.reduce((a, b) => a + b, 0)).toBe(total);
      expect(parts.every((p) => Number.isSafeInteger(p) && p >= 0)).toBe(true);
    }
  });
  it('does not lose precision on very large totals', () => {
    const total = 9_000_000_000_000_000; // under 2^53
    const parts = allocateLargestRemainder(total, [3, 3, 3]);
    expect(parts.reduce((a, b) => a + b, 0)).toBe(total);
  });
  it('rejects fractions and negatives', () => {
    expect(() => allocateLargestRemainder(1.5, [1])).toThrow();
    expect(() => allocateLargestRemainder(10, [-1, 2])).toThrow();
    expect(() => allocateLargestRemainder(10, [])).toThrow();
  });
  it('mapping foots: stage amounts plus supervision shares equal the estimate total', () => {
    const stages = [4_500_000_00, 3_250_000_00, 1_999_999_99, 750_000_01, 2_000_000_00, 1_000_000_00];
    const supervision = 1_234_567_89;
    const shares = allocateLargestRemainder(supervision, stages);
    const planned = stages.map((s, i) => s + shares[i]);
    expect(planned.reduce((a, b) => a + b, 0)).toBe(stages.reduce((a, b) => a + b, 0) + supervision);
  });
});
