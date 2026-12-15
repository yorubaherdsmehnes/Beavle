import { describe, expect, it } from 'vitest';
import { formatKobo, isWholeKobo, nairaToKobo } from '../money';

describe('money', () => {
  it('converts naira to whole kobo without float drift', () => {
    expect(nairaToKobo(0.1 + 0.2)).toBe(30);
    expect(nairaToKobo(1234567.89)).toBe(123456789);
    expect(nairaToKobo(19.99)).toBe(1999);
  });
  it('rejects negatives and non-numbers', () => {
    expect(() => nairaToKobo(-1)).toThrow();
    expect(() => nairaToKobo(NaN)).toThrow();
  });
  it('knows whole kobo', () => {
    expect(isWholeKobo(100)).toBe(true);
    expect(isWholeKobo(1.5)).toBe(false);
    expect(isWholeKobo(-1)).toBe(false);
    expect(isWholeKobo('5')).toBe(false);
  });
  it('formats', () => {
    expect(formatKobo(123456789)).toContain('1,234,567.89');
    expect(formatKobo(5)).toContain('0.05');
  });
});
