import { addDays, fromParts, type IsoDate } from '../time/IsoDate';

export interface Holiday {
  readonly date: IsoDate;
  readonly name: string;
}

/**
 * Dimanche de Pâques (algorithme de Meeus/Jones/Butcher, calendrier grégorien).
 */
export function easterSunday(year: number): IsoDate {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return fromParts(year, month, day);
}

/** Les 11 jours fériés nationaux (hors Alsace-Moselle et outre-mer). */
export function frenchHolidays(year: number): Holiday[] {
  const easter = easterSunday(year);
  return [
    { date: fromParts(year, 1, 1), name: "Jour de l'an" },
    { date: addDays(easter, 1), name: 'Lundi de Pâques' },
    { date: fromParts(year, 5, 1), name: 'Fête du Travail' },
    { date: fromParts(year, 5, 8), name: 'Victoire 1945' },
    { date: addDays(easter, 39), name: 'Ascension' },
    { date: addDays(easter, 50), name: 'Lundi de Pentecôte' },
    { date: fromParts(year, 7, 14), name: 'Fête nationale' },
    { date: fromParts(year, 8, 15), name: 'Assomption' },
    { date: fromParts(year, 11, 1), name: 'Toussaint' },
    { date: fromParts(year, 11, 11), name: 'Armistice 1918' },
    { date: fromParts(year, 12, 25), name: 'Noël' },
  ].sort((x, y) => (x.date < y.date ? -1 : 1));
}
