import { frenchHolidays, type Holiday } from './frenchHolidays';
import { isoWeekday, yearOf, type IsoDate } from '../time/IsoDate';

export type DayKind = 'workday' | 'weekend' | 'holiday';

/** Calendrier ouvré : lundi → vendredi, hors jours fériés. Met en cache les fériés par année. */
export class WorkingCalendar {
  private readonly holidaysByYear = new Map<number, Map<IsoDate, Holiday>>();

  public kindOf(date: IsoDate): DayKind {
    if (this.holidayOn(date) !== undefined) return 'holiday';
    return isoWeekday(date) >= 6 ? 'weekend' : 'workday';
  }

  public isWorkingDay(date: IsoDate): boolean {
    return this.kindOf(date) === 'workday';
  }

  public holidayOn(date: IsoDate): Holiday | undefined {
    return this.holidaysOf(yearOf(date)).get(date);
  }

  private holidaysOf(year: number): Map<IsoDate, Holiday> {
    let holidays = this.holidaysByYear.get(year);
    if (holidays === undefined) {
      holidays = new Map(frenchHolidays(year).map((h) => [h.date, h]));
      this.holidaysByYear.set(year, holidays);
    }
    return holidays;
  }
}
