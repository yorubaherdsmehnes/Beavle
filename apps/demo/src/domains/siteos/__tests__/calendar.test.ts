import { describe, expect, it } from 'vitest';
import { easterSunday, holidaySet, isWorkingDay, nigerianHolidays, onOrAfterWorkingDay, weekday } from '../calendar';

describe('calendar', () => {
  it('finds Easter', () => {
    expect(easterSunday(2025)).toBe('2025-04-20');
    expect(easterSunday(2026)).toBe('2026-04-05');
    expect(easterSunday(2027)).toBe('2027-03-28');
  });
  it('lists the calculable holidays for 2027', () => {
    const h = Object.fromEntries(nigerianHolidays(2027).map((x) => [x.name, x.date]));
    expect(h['Good Friday']).toBe('2027-03-26');
    expect(h['Easter Monday']).toBe('2027-03-29');
    expect(h['Democracy Day']).toBe('2027-06-12');
    expect(h['Christmas Day']).toBe('2027-12-25');
  });
  it('moves a Sunday holiday to the Monday after', () => {
    expect(nigerianHolidays(2023).some((h) => h.date === '2023-01-02')).toBe(true);
    expect(nigerianHolidays(2022).some((h) => h.date === '2022-12-26')).toBe(true);
  });
  it('treats Sunday and holidays as rest days, Saturday as a working day', () => {
    const hs = holidaySet('2026-12-01', '2027-01-31');
    expect(weekday('2026-12-13')).toBe(0);
    expect(isWorkingDay('2026-12-13', hs)).toBe(false);
    expect(isWorkingDay('2026-12-12', hs)).toBe(true);
    expect(isWorkingDay('2026-12-25', hs)).toBe(false);
    expect(onOrAfterWorkingDay('2026-12-25', hs)).toBe('2026-12-28');
  });
  it('honours extra holidays the owner adds', () => {
    const hs = holidaySet('2027-03-01', '2027-03-31', ['2027-03-10']);
    expect(isWorkingDay('2027-03-10', hs)).toBe(false);
  });
});
