import type { WorkingCalendar } from '../../domain/calendar/WorkingCalendar';
import type { AbsenceKind } from '../../domain/model/Absence';
import { shiftDurationMinutes } from '../../domain/model/Shift';
import { evaluateWeek, type WorkTimeAlert } from '../../domain/rules/ChildminderRules';
import { addDays, fromParts, monthOf, startOfIsoWeek, type IsoDate } from '../../domain/time/IsoDate';
import type { AbsenceRepository } from '../ports/AbsenceRepository';
import type { ShiftRepository } from '../ports/ShiftRepository';
import { buildPlanningDays, sumShiftMinutes, type PlanningDay } from './planningDays';

export type { PlanningDay } from './planningDays';

export interface MonthPlanning {
  /** Grille complète lundi → dimanche (5 ou 6 semaines). */
  readonly days: readonly PlanningDay[];
  readonly totalMinutes: number;
  readonly workedDays: number;
  /** Alertes légales par semaine de la grille (semaines sans alerte omises). */
  readonly weekAlerts: readonly { readonly monday: IsoDate; readonly alerts: readonly WorkTimeAlert[] }[];
  /** Total de chaque semaine de la grille (semaine entière, même à cheval sur deux mois). */
  readonly weeks: readonly WeekTotal[];
  /** Jours d'absence du mois, par type. */
  readonly absenceDays: Readonly<Partial<Record<AbsenceKind, number>>>;
}

export interface WeekTotal {
  readonly monday: IsoDate;
  readonly minutes: number;
}

export class GetMonthPlanning {
  private readonly shifts: ShiftRepository;
  private readonly absences: AbsenceRepository;
  private readonly calendar: WorkingCalendar;

  public constructor(shifts: ShiftRepository, absences: AbsenceRepository, calendar: WorkingCalendar) {
    this.shifts = shifts;
    this.absences = absences;
    this.calendar = calendar;
  }

  public async execute(year: number, month: number): Promise<MonthPlanning> {
    const firstOfMonth = fromParts(year, month, 1);
    const lastOfMonth = addDays(fromParts(month === 12 ? year + 1 : year, month === 12 ? 1 : month + 1, 1), -1);
    const gridStart = startOfIsoWeek(firstOfMonth);
    const gridEnd = addDays(startOfIsoWeek(lastOfMonth), 6);

    const [shifts, absences] = await Promise.all([
      this.shifts.findBetween(gridStart, gridEnd),
      this.absences.findOverlapping(gridStart, gridEnd),
    ]);
    const days = buildPlanningDays(gridStart, gridEnd, shifts, absences, this.calendar, (d) => monthOf(d) === month);
    const weekAlerts = [];
    const weeks: WeekTotal[] = [];
    for (let monday = gridStart; monday <= gridEnd; monday = addDays(monday, 7)) {
      const sunday = addDays(monday, 6);
      const weekShifts = shifts.filter((s) => s.date >= monday && s.date <= sunday);
      weeks.push({ monday, minutes: weekShifts.reduce((sum, s) => sum + shiftDurationMinutes(s), 0) });
      const alerts = evaluateWeek(weekShifts);
      if (alerts.length > 0) weekAlerts.push({ monday, alerts });
    }
    const absenceDays: Partial<Record<AbsenceKind, number>> = {};
    for (const day of days) {
      if (day.inScope && day.status === 'absence') absenceDays[day.absence.kind] = (absenceDays[day.absence.kind] ?? 0) + 1;
    }
    return { days, ...sumShiftMinutes(days), weekAlerts, weeks, absenceDays };
  }
}
