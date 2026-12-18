import { DomainError } from '../DomainError';

/** Heure de la journée, stockée en minutes depuis minuit (0 à 1439). */
export type TimeOfDay = number & { readonly __brand: 'TimeOfDay' };

const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function parseTimeOfDay(value: string): TimeOfDay {
  const match = TIME_PATTERN.exec(value);
  if (match === null) {
    throw new DomainError(`Heure invalide : ${value} (format attendu HH:MM)`);
  }
  return (Number(match[1]) * 60 + Number(match[2])) as TimeOfDay;
}

export function formatTimeOfDay(time: TimeOfDay): string {
  const hours = Math.floor(time / 60);
  const minutes = time % 60;
  return `${hours} h ${String(minutes).padStart(2, '0')}`;
}

/** Durée lisible : 570 → « 9 h 30 ». */
export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return `${hours} h ${String(rest).padStart(2, '0')}`;
}

const LAST_MINUTE_OF_DAY = 23 * 60 + 59;

/**
 * Avance ou recule d'un pas en se calant sur la grille du pas :
 * 08:10 +30 → 08:30, 08:10 −30 → 08:00. Bornée à la journée.
 */
export function stepTimeOfDay(time: TimeOfDay, direction: 1 | -1, stepMinutes = 30): TimeOfDay {
  const snapped = direction === 1
    ? Math.floor(time / stepMinutes) * stepMinutes + stepMinutes
    : Math.ceil(time / stepMinutes) * stepMinutes - stepMinutes;
  return Math.min(Math.max(snapped, 0), LAST_MINUTE_OF_DAY) as TimeOfDay;
}

/** Format des champs de saisie : 570 → « 09:30 ». */
export function toInputValue(time: TimeOfDay): string {
  return `${String(Math.floor(time / 60)).padStart(2, '0')}:${String(time % 60).padStart(2, '0')}`;
}
