import type { WorkingCalendar } from '../../domain/calendar/WorkingCalendar';
import {
  ANNUAL_LEAVE_DAYS,
  isLeaveDateDeadlineNear,
  leaveYearOf,
  nannyLeaveDaysTaken,
  shortSickDays,
  UNPAID_SICK_DAYS_LIMIT,
} from '../../domain/rules/LeaveRules';
import { addDays, type IsoDate } from '../../domain/time/IsoDate';
import type { AbsenceRepository } from '../ports/AbsenceRepository';

export interface LeaveSummary {
  readonly leaveYear: { readonly from: IsoDate; readonly to: IsoDate };
  readonly nannyLeaveDays: number;
  readonly annualLeaveDays: number;
  readonly sickDays: number;
  readonly sickDaysLimit: number;
  readonly showDateDeadline: boolean;
}

/** Compteurs affichés dans l'onglet Absences. */
export class GetLeaveSummary {
  private readonly absences: AbsenceRepository;
  private readonly calendar: WorkingCalendar;

  public constructor(absences: AbsenceRepository, calendar: WorkingCalendar) {
    this.absences = absences;
    this.calendar = calendar;
  }

  public async execute(today: IsoDate): Promise<LeaveSummary> {
    const leaveYear = leaveYearOf(today);
    const from = addDays(today, -364) < leaveYear.from ? addDays(today, -364) : leaveYear.from;
    const absences = await this.absences.findOverlapping(from, leaveYear.to);
    return {
      leaveYear,
      nannyLeaveDays: nannyLeaveDaysTaken(absences, today, this.calendar),
      annualLeaveDays: ANNUAL_LEAVE_DAYS,
      sickDays: shortSickDays(absences, today, this.calendar),
      sickDaysLimit: UNPAID_SICK_DAYS_LIMIT,
      showDateDeadline: isLeaveDateDeadlineNear(today),
    };
  }
}
