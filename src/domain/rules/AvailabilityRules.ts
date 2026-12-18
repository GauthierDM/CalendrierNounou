import { DomainError } from '../DomainError';
import { isoWeekday, type IsoDate } from '../time/IsoDate';
import { formatTimeOfDay, type TimeOfDay } from '../time/TimeOfDay';

/**
 * Disponibilités de la nounou : heure de fin maximale par jour (1 = lundi … 5 = vendredi).
 * Mercredi : pas de garde l'après-midi, fin à 13 h au plus tard.
 */
export const LATEST_END_BY_WEEKDAY: Readonly<Partial<Record<number, TimeOfDay>>> = {
  3: (13 * 60) as TimeOfDay,
};

export function latestEndOn(date: IsoDate): TimeOfDay | undefined {
  return LATEST_END_BY_WEEKDAY[isoWeekday(date)];
}

export function assertWithinAvailability(date: IsoDate, end: TimeOfDay): void {
  const latest = latestEndOn(date);
  if (latest !== undefined && end > latest) {
    throw new DomainError(`Le mercredi, la garde se termine au plus tard à ${formatTimeOfDay(latest)}.`);
  }
}
