import { addDays, holidaySet, isWorkingDay, monthOf, onOrAfterWorkingDay, toDayNumber } from './calendar';

export interface StageInput {
  id: string;
  /** Working days of effort the stage needs. */
  durationDays: number;
  /** Calendar days the work must rest afterwards (for example concrete curing) before the next stage starts. */
  curingDays: number;
  /** Rain slows this stage down during the rainy months. */
  weatherSensitive: boolean;
  /** Certified stages keep their dates. They are never moved. */
  fixed?: { start: string; due: string } | null;
}

export interface ScheduleSettings {
  startDate: string;
  /** Months (1 to 12) counted as rainy season. */
  rainyMonths: number[];
  /** Extra percent of time a weather-sensitive stage needs in the rainy season. 15 means 15% slower. */
  weatherBufferPct: number;
  /** Holidays the calendar cannot know, such as Eid, as YYYY-MM-DD. */
  extraHolidays: string[];
}

export interface ScheduledStage {
  id: string;
  start: string;
  due: string;
  /** Calendar days spent on rest days or holidays inside the stage. */
  restDaysInside: number;
  /** Extra working days added by the weather buffer. */
  weatherDaysAdded: number;
  /** First day the next stage may start (after curing). */
  readyForNext: string;
}

export interface ScheduleResult { stages: ScheduledStage[]; finish: string | null; holidaysUsed: string[] }

const isIso = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

/**
 * Stages run one after another. Each stage starts on a working day, needs `durationDays` of effort, and skips Sundays
 * and holidays. In the rainy months a weather-sensitive stage only achieves 1/(1 + buffer) of a day per working day.
 * After the stage, curing days pass (calendar days) before the next stage may start.
 */
export function buildSchedule(stages: StageInput[], settings: ScheduleSettings): ScheduleResult {
  if (!isIso(settings.startDate)) throw new Error('Choose the date work starts.');
  if (!Number.isFinite(settings.weatherBufferPct) || settings.weatherBufferPct < 0 || settings.weatherBufferPct > 100) throw new Error('The weather buffer must be between 0 and 100 percent.');
  if (settings.extraHolidays.some((d) => !isIso(d))) throw new Error('Extra holidays must be dates like 2027-03-10.');
  const rainy = new Set(settings.rainyMonths);
  const maxYearSpan = addDays(settings.startDate, 3650 * 2);
  const holidays = holidaySet(settings.startDate, maxYearSpan, settings.extraHolidays);
  const slow = 1 + settings.weatherBufferPct / 100;

  let cursor = onOrAfterWorkingDay(settings.startDate, holidays);
  const out: ScheduledStage[] = [];
  const used = new Set<string>();

  for (const st of stages) {
    if (st.fixed) {
      const ready = onOrAfterWorkingDay(addDays(st.fixed.due, 1 + st.curingDays), holidays);
      if (toDayNumber(ready) > toDayNumber(cursor)) cursor = ready;
      out.push({ id: st.id, start: st.fixed.start, due: st.fixed.due, restDaysInside: 0, weatherDaysAdded: 0, readyForNext: ready });
      continue;
    }
    if (!Number.isInteger(st.durationDays) || st.durationDays < 1 || st.durationDays > 3650) {
      throw new Error('Every stage needs between 1 and 3650 working days.');
    }
    if (!Number.isInteger(st.curingDays) || st.curingDays < 0 || st.curingDays > 60) throw new Error('Curing days must be between 0 and 60.');

    const start = cursor;
    let day = start;
    let effort = 0;
    let workedDays = 0;
    let rest = 0;
    for (let guard = 0; guard < 8000; guard++) {
      if (isWorkingDay(day, holidays)) {
        workedDays++;
        effort += st.weatherSensitive && rainy.has(monthOf(day)) ? 1 / slow : 1;
        if (effort >= st.durationDays - 1e-9) break;
      } else {
        rest++;
        used.add(day);
      }
      day = addDays(day, 1);
    }
    const ready = onOrAfterWorkingDay(addDays(day, 1 + st.curingDays), holidays);
    out.push({ id: st.id, start, due: day, restDaysInside: rest, weatherDaysAdded: Math.max(0, workedDays - st.durationDays), readyForNext: ready });
    cursor = ready;
  }

  const finish = out.length ? out.reduce((m, s) => (s.due > m ? s.due : m), out[0].due) : null;
  return { stages: out, finish, holidaysUsed: [...used].filter((d) => holidays.has(d)).sort() };
}
