import type { WorkingCalendar } from '../../domain/calendar/WorkingCalendar';
import { evaluateWeek, type WorkTimeAlert } from '../../domain/rules/ChildminderRules';
import { addDays, startOfIsoWeek, type IsoDate } from '../../domain/time/IsoDate';
import type { AbsenceRepository } from '../ports/AbsenceRepository';
import type { ShiftRepository } from '../ports/ShiftRepository';
import { buildPlanningDays, sumShiftMinutes, type PlanningDay } from './planningDays';

export interface WeekSummary {
  readonly monday: IsoDate;
  readonly days: readonly PlanningDay[];
  readonly totalMinutes: number;
  readonly alerts: readonly WorkTimeAlert[];
}

export class GetWeekSummary {
  private readonly shifts: ShiftRepository;
  private readonly absences: AbsenceRepository;
  private readonly calendar: WorkingCalendar;

  public constructor(shifts: ShiftRepository, absences: AbsenceRepository, calendar: WorkingCalendar) {
    this.shifts = shifts;
    this.absences = absences;
    this.calendar = calendar;
  }

  public async execute(anyDayOfWeek: IsoDate): Promise<WeekSummary> {
    const monday = startOfIsoWeek(anyDayOfWeek);
    const sunday = addDays(monday, 6);
    const [shifts, absences] = await Promise.all([this.shifts.findBetween(monday, sunday), this.absences.findOverlapping(monday, sunday)]);
    const days = buildPlanningDays(monday, sunday, shifts, absences, this.calendar, () => true);
    return { monday, days, totalMinutes: sumShiftMinutes(days).totalMinutes, alerts: evaluateWeek(shifts) };
  }
}
