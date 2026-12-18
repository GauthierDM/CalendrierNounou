import { DomainError } from '../DomainError';
import type { IsoDate } from '../time/IsoDate';
import type { TimeOfDay } from '../time/TimeOfDay';

/** Une journée de garde saisie par un parent. */
export interface Shift {
  readonly id: string;
  readonly date: IsoDate;
  readonly start: TimeOfDay;
  readonly end: TimeOfDay;
  readonly authorId: string;
  readonly note?: string;
}

export function createShift(props: Shift): Shift {
  if (props.end <= props.start) {
    throw new DomainError("L'heure de départ doit être après l'heure d'arrivée.");
  }
  const note = props.note?.trim();
  return note ? { ...props, note } : { id: props.id, date: props.date, start: props.start, end: props.end, authorId: props.authorId };
}

export function shiftDurationMinutes(shift: Shift): number {
  return shift.end - shift.start;
}
