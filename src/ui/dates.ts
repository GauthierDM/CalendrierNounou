import { fromParts, type IsoDate } from '../domain/time/IsoDate';

export const MONTH_NAMES = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];

export function todayIso(): IsoDate {
  const now = new Date();
  return fromParts(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

const longFormat = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const shortFormat = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** « Mardi 12 janvier » */
export function formatLongDate(date: IsoDate): string {
  return capitalize(longFormat.format(new Date(`${date}T00:00:00Z`)));
}

/** « mar. 12 janv. » */
export function formatShortDate(date: IsoDate): string {
  return shortFormat.format(new Date(`${date}T00:00:00Z`));
}

const dayMonthFormat = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', timeZone: 'UTC' });

/** « 28 déc. » */
export function formatDayMonth(date: IsoDate): string {
  return dayMonthFormat.format(new Date(`${date}T00:00:00Z`));
}
