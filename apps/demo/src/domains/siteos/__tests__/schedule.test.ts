import { describe, expect, it } from 'vitest';
import { buildSchedule, type ScheduleSettings, type StageInput } from '../schedule';
import { overallProgress } from '../progress';

const base: ScheduleSettings = { startDate: '2026-12-14', rainyMonths: [], weatherBufferPct: 0, extraHolidays: [] };
const st = (id: string, durationDays: number, extra: Partial<StageInput> = {}): StageInput => ({ id, durationDays, curingDays: 0, weatherSensitive: false, ...extra });

describe('buildSchedule', () => {
  it('runs stages one after another and skips Sundays', () => {
    const r = buildSchedule([st('a', 5), st('b', 3)], base);
    expect(r.stages[0]).toMatchObject({ start: '2026-12-14', due: '2026-12-18' });
    expect(r.stages[1]).toMatchObject({ start: '2026-12-19', due: '2026-12-22' });
    expect(r.finish).toBe('2026-12-22');
  });
  it('starts on the next working day when the start date is a Sunday or holiday', () => {
    expect(buildSchedule([st('a', 1)], { ...base, startDate: '2026-12-13' }).stages[0].start).toBe('2026-12-14');
    expect(buildSchedule([st('a', 1)], { ...base, startDate: '2027-01-01' }).stages[0].start).toBe('2027-01-02');
  });
  it('skips Christmas and Boxing Day inside a stage', () => {
    const r = buildSchedule([st('a', 4)], { ...base, startDate: '2026-12-23' });
    expect(r.stages[0].due).toBe('2026-12-29');
    expect(r.stages[0].restDaysInside).toBe(3);
    expect(r.holidaysUsed).toContain('2026-12-25');
  });
  it('waits for curing before the next stage', () => {
    const r = buildSchedule([st('a', 5, { curingDays: 7 }), st('b', 2)], base);
    expect(r.stages[0].due).toBe('2026-12-18');
    expect(r.stages[1].start).toBe('2026-12-28');
  });
  it('adds weather time to sensitive stages in the rainy season only', () => {
    const rain = { ...base, startDate: '2027-07-05', rainyMonths: [7], weatherBufferPct: 100 };
    const wet = buildSchedule([st('a', 2, { weatherSensitive: true })], rain).stages[0];
    expect(wet.due).toBe('2027-07-08');
    expect(wet.weatherDaysAdded).toBe(2);
    const dry = buildSchedule([st('a', 2, { weatherSensitive: false })], rain).stages[0];
    expect(dry.due).toBe('2027-07-06');
  });
  it('never moves a certified stage', () => {
    const r = buildSchedule([st('a', 1, { fixed: { start: '2026-12-01', due: '2026-12-10' } }), st('b', 2)], base);
    expect(r.stages[0]).toMatchObject({ start: '2026-12-01', due: '2026-12-10' });
    expect(r.stages[1].start).toBe('2026-12-14');
  });
  it('rejects bad input', () => {
    expect(() => buildSchedule([st('a', 0)], base)).toThrow();
    expect(() => buildSchedule([st('a', 1)], { ...base, weatherBufferPct: 150 })).toThrow();
    expect(() => buildSchedule([st('a', 1)], { ...base, startDate: 'soon' })).toThrow();
    expect(() => buildSchedule([st('a', 1)], { ...base, extraHolidays: ['x'] })).toThrow();
  });
});

describe('overallProgress', () => {
  it('weights by working days when every stage has them', () => {
    expect(overallProgress([{ progressPct: 100, durationDays: 10, plannedKobo: 1 }, { progressPct: 0, durationDays: 30, plannedKobo: 1 }])).toBe(25);
  });
  it('falls back to cost, then to equal weight', () => {
    expect(overallProgress([{ progressPct: 100, durationDays: null, plannedKobo: 300 }, { progressPct: 0, durationDays: 5, plannedKobo: 100 }])).toBe(75);
    expect(overallProgress([{ progressPct: 100, durationDays: null, plannedKobo: 0 }, { progressPct: 0, durationDays: null, plannedKobo: 0 }])).toBe(50);
    expect(overallProgress([])).toBe(0);
  });
});
