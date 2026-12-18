import { addDays, type IsoDate } from '../../domain/time/IsoDate';
import type { TimeOfDay } from '../../domain/time/TimeOfDay';
import type { ShiftRepository } from '../ports/ShiftRepository';

export interface UsualHours {
  readonly start: TimeOfDay;
  readonly end: TimeOfDay;
}

/** Horaires habituels d'un jour : ceux du même jour de la semaine le plus récent (8 semaines au plus). */
export class GetUsualHours {
  private readonly shifts: ShiftRepository;

  public constructor(shifts: ShiftRepository) {
    this.shifts = shifts;
  }

  public async execute(date: IsoDate): Promise<UsualHours | null> {
    for (let week = 1; week <= 8; week++) {
      const sameDay = addDays(date, -7 * week);
      const [shift] = await this.shifts.findBetween(sameDay, sameDay);
      if (shift !== undefined) return { start: shift.start, end: shift.end };
    }
    return null;
  }
}
