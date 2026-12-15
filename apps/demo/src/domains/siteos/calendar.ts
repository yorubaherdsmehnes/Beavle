/**
 * Working-day calendar for Nigerian building sites.
 * Work runs Monday to Saturday. Sundays and public holidays are rest days.
 * Dates are plain 'YYYY-MM-DD' strings, handled in UTC so the time zone of the server or phone never shifts a day.
 */

const DAY_MS = 86_400_000;

export const toDayNumber = (iso: string): number => {
  const [y, m, d] = iso.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / DAY_MS);
};
export const fromDayNumber = (n: number): string => new Date(n * DAY_MS).toISOString().slice(0, 10);
export const addDays = (iso: string, days: number): string => fromDayNumber(toDayNumber(iso) + days);
/** 0 = Sunday ... 6 = Saturday */
export const weekday = (iso: string): number => new Date(toDayNumber(iso) * DAY_MS).getUTCDay();
export const monthOf = (iso: string): number => Number(iso.slice(5, 7));

/** Easter Sunday for a year (Anonymous Gregorian algorithm). */
export function easterSunday(year: number): string {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export interface Holiday { date: string; name: string }

/**
 * Public holidays that fall on the same date or can be worked out every year:
 * New Year, Good Friday, Easter Monday, Workers' Day, Democracy Day (12 June), Independence Day, Christmas, Boxing Day.
 * A fixed-date holiday that lands on a Sunday is observed on the Monday after.
 *
 * The Islamic holidays (Eid al-Fitr, Eid al-Adha, Mawlid) move with the moon and are announced each year by the
 * Federal Government, so they cannot be calculated. The owner adds them as extra holidays on the schedule.
 */
export function nigerianHolidays(year: number): Holiday[] {
  const fixed: [string, string][] = [
    [`${year}-01-01`, "New Year's Day"],
    [`${year}-05-01`, "Workers' Day"],
    [`${year}-06-12`, 'Democracy Day'],
    [`${year}-10-01`, 'Independence Day'],
    [`${year}-12-25`, 'Christmas Day'],
    [`${year}-12-26`, 'Boxing Day'],
  ];
  const out: Holiday[] = fixed.map(([date, name]) => (weekday(date) === 0 ? { date: addDays(date, 1), name: `${name} (observed)` } : { date, name }));
  const easter = easterSunday(year);
  out.push({ date: addDays(easter, -2), name: 'Good Friday' }, { date: addDays(easter, 1), name: 'Easter Monday' });
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

/** Holidays for every year touched by a date range, plus the owner's extra holidays. */
export function holidaySet(fromIso: string, toIso: string, extra: string[] = []): Set<string> {
  const set = new Set<string>(extra);
  for (let y = Number(fromIso.slice(0, 4)) - 1; y <= Number(toIso.slice(0, 4)) + 1; y++) {
    for (const h of nigerianHolidays(y)) set.add(h.date);
  }
  return set;
}

export const isWorkingDay = (iso: string, holidays: Set<string>): boolean => weekday(iso) !== 0 && !holidays.has(iso);

/** The given day if it is a working day, otherwise the next one. */
export function onOrAfterWorkingDay(iso: string, holidays: Set<string>): string {
  let d = iso;
  for (let i = 0; i < 400 && !isWorkingDay(d, holidays); i++) d = addDays(d, 1);
  return d;
}
