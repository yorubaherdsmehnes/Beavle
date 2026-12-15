import { describe, expect, it } from 'vitest';
import { mapBeginEstimate } from '../beginMapping';
import { BEGIN_EXAMPLE } from '../beginExample';

describe('mapBeginEstimate', () => {
  const m = mapBeginEstimate(BEGIN_EXAMPLE);
  it('makes the six stages in order with whole-kobo money', () => {
    expect(m.stages.map((s) => s.code)).toEqual(['SUB', 'SUP', 'ROF', 'MEP', 'FIN', 'EXT']);
    expect(m.itemsTotalKobo).toBe(2_110_000_000);
    expect(m.supervisionKobo).toBe(105_500_000);
    expect(m.totalKobo).toBe(2_215_500_000);
  });
  it('turns person-days and crew size into working days', () => {
    expect(m.stages.map((s) => s.durationDays)).toEqual([15, 44, 10, 12, 30, 9]);
  });
  it('spreads supervision by duration and the shares add up exactly', () => {
    expect(m.supervisionBasis).toBe('duration');
    expect(m.stages.reduce((a, s) => a + s.supervisionKobo, 0)).toBe(105_500_000);
    expect(m.stages[1].supervisionKobo).toBeGreaterThan(m.stages[0].supervisionKobo);
  });
  it('places lines by trade or description when no stage is given', () => {
    const r = mapBeginEstimate({ items: [{ description: 'Roof sheets', amountNaira: 100 }, { trade: 'Electrical', amountNaira: 50 }] });
    expect(r.stages.map((s) => s.code)).toEqual(['ROF', 'MEP']);
  });
  it('refuses lines it cannot place instead of dropping them', () => {
    expect(() => mapBeginEstimate({ items: [{ description: 'Mystery', amountNaira: 10 }] })).toThrow(/could not be placed/);
  });
  it('checks the expected total', () => {
    expect(() => mapBeginEstimate({ ...BEGIN_EXAMPLE, expectedTotalNaira: 1 })).toThrow(/do not add up/);
    expect(() => mapBeginEstimate({ ...BEGIN_EXAMPLE, expectedTotalNaira: 22_155_000 })).not.toThrow();
  });
  it('leaves durations blank and spreads by amount when person-days are missing', () => {
    const r = mapBeginEstimate({ supervisionNaira: 100, items: [{ stage: 'SUB', amountNaira: 100 }, { stage: 'SUP', amountNaira: 300 }] });
    expect(r.supervisionBasis).toBe('amount');
    expect(r.stages.map((s) => s.durationDays)).toEqual([null, null]);
    expect(r.stages.map((s) => s.supervisionKobo)).toEqual([2500, 7500]);
    expect(r.warnings.length).toBeGreaterThan(0);
  });
  it('rejects empty and invalid estimates', () => {
    expect(() => mapBeginEstimate({ items: [] })).toThrow();
    expect(() => mapBeginEstimate({ crewSize: 0, items: [{ stage: 'SUB', amountNaira: 1 }] })).toThrow();
    expect(() => mapBeginEstimate({ items: [{ stage: 'SUB', amountNaira: -5 }] })).toThrow();
  });
});
