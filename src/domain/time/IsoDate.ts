import { DomainError } from '../DomainError';

/**
 * Date civile sans heure ni fuseau, au format AAAA-MM-JJ.
 * On évite `Date` dans le domaine : un jour reste le même jour quel que soit le fuseau.
 */
export type IsoDate = string & { readonly __brand: 'IsoDate' };

const ISO_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isoDate(value: string): IsoDate {
  const match = ISO_PATTERN.exec(value);
  if (match === null) {
    throw new DomainError(`Date invalide : ${value}`);
  }
  const [, y, m, d] = match;
  const asUtc = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)));
  if (toIsoDateFromUtc(asUtc) !== value) {
    throw new DomainError(`Date inexistante : ${value}`);
  }
  return value as IsoDate;
}

export function fromParts(year: number, month: number, day: number): IsoDate {
  return toIsoDateFromUtc(new Date(Date.UTC(year, month - 1, day)));
}

export function addDays(date: IsoDate, days: number): IsoDate {
  const utc = toUtc(date);
  utc.setUTCDate(utc.getUTCDate() + days);
  return toIsoDateFromUtc(utc);
}

/** 1 = lundi … 7 = dimanche (norme ISO 8601). */
export function isoWeekday(date: IsoDate): number {
  const day = toUtc(date).getUTCDay();
  return day === 0 ? 7 : day;
}

export function startOfIsoWeek(date: IsoDate): IsoDate {
  return addDays(date, 1 - isoWeekday(date));
}

export function yearOf(date: IsoDate): number {
  return Number(date.slice(0, 4));
}

export function monthOf(date: IsoDate): number {
  return Number(date.slice(5, 7));
}

export function compareIsoDates(a: IsoDate, b: IsoDate): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Liste inclusive des jours entre `from` et `to`. */
export function daysBetween(from: IsoDate, to: IsoDate): IsoDate[] {
  const days: IsoDate[] = [];
  for (let current = from; current <= to; current = addDays(current, 1)) {
    days.push(current);
  }
  return days;
}

function toUtc(date: IsoDate): Date {
  return new Date(`${date}T00:00:00Z`);
}

function toIsoDateFromUtc(date: Date): IsoDate {
  return date.toISOString().slice(0, 10) as IsoDate;
}
