import type { WorkingCalendar } from '../../domain/calendar/WorkingCalendar';
import { addDays, type IsoDate } from '../../domain/time/IsoDate';
import type { AbsenceRepository } from '../ports/AbsenceRepository';
import type { ShiftRepository } from '../ports/ShiftRepository';
import { buildPlanningDays, type PlanningDay } from './planningDays';

export interface UpcomingDays {
  /** Aujourd'hui, ou null le week-end. */
  readonly today: PlanningDay | null;
  /** Prochain jour ouvré après aujourd'hui (lundi si on est vendredi). */
  readonly next: PlanningDay;
}

/** « Aujourd'hui / Demain » : ce que la nounou veut voir en ouvrant l'appli. */
export class GetUpcomingDays {
  private readonly shifts: ShiftRepository;
  private readonly absences: AbsenceRepository;
  private readonly calendar: WorkingCalendar;

  public constructor(shifts: ShiftRepository, absences: AbsenceRepository, calendar: WorkingCalendar) {
    this.shifts = shifts;
    this.absences = absences;
    this.calendar = calendar;
  }

  public async execute(today: IsoDate): Promise<UpcomingDays> {
    let nextDate = addDays(today, 1);
    // Jours fériés et week-ends sautés ; 10 jours suffisent même autour de Noël.
    for (let i = 0; i < 10 && !this.calendar.isWorkingDay(nextDate); i++) nextDate = addDays(nextDate, 1);
    const [shifts, absences] = await Promise.all([this.shifts.findBetween(today, nextDate), this.absences.findOverlapping(today, nextDate)]);
    const days = buildPlanningDays(today, nextDate, shifts, absences, this.calendar, () => true);
    const first = days[0];
    const last = days[days.length - 1];
    if (first === undefined || last === undefined) throw new Error('Période vide.');
    return { today: first.status === 'weekend' ? null : first, next: last };
  }
}
