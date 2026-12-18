import type { WorkingCalendar } from '../../domain/calendar/WorkingCalendar';
import { absenceCovers, type Absence } from '../../domain/model/Absence';
import type { Shift } from '../../domain/model/Shift';
import { daysBetween, type IsoDate } from '../../domain/time/IsoDate';

export type PlanningDay =
  | { readonly date: IsoDate; readonly inScope: boolean; readonly status: 'weekend' | 'empty' }
  | { readonly date: IsoDate; readonly inScope: boolean; readonly status: 'holiday'; readonly holidayName: string }
  | { readonly date: IsoDate; readonly inScope: boolean; readonly status: 'absence'; readonly absence: Absence }
  | { readonly date: IsoDate; readonly inScope: boolean; readonly status: 'shift'; readonly shift: Shift };

/** Statut de chaque jour : férié > week-end > absence > journée saisie > vide. */
export function buildPlanningDays(
  from: IsoDate,
  to: IsoDate,
  shifts: readonly Shift[],
  absences: readonly Absence[],
  calendar: WorkingCalendar,
  inScope: (date: IsoDate) => boolean,
): PlanningDay[] {
  const shiftByDate = new Map(shifts.map((s) => [s.date, s]));
  return daysBetween(from, to).map((date): PlanningDay => {
    const scoped = inScope(date);
    const holiday = calendar.holidayOn(date);
    if (holiday !== undefined) return { date, inScope: scoped, status: 'holiday', holidayName: holiday.name };
    if (calendar.kindOf(date) === 'weekend') return { date, inScope: scoped, status: 'weekend' };
    const absence = absences.find((a) => absenceCovers(a, date));
    if (absence !== undefined) return { date, inScope: scoped, status: 'absence', absence };
    const shift = shiftByDate.get(date);
    return shift === undefined ? { date, inScope: scoped, status: 'empty' } : { date, inScope: scoped, status: 'shift', shift };
  });
}

export function sumShiftMinutes(days: readonly PlanningDay[]): { totalMinutes: number; workedDays: number } {
  let totalMinutes = 0;
  let workedDays = 0;
  for (const day of days) {
    if (day.inScope && day.status === 'shift') {
      totalMinutes += day.shift.end - day.shift.start;
      workedDays += 1;
    }
  }
  return { totalMinutes, workedDays };
}
