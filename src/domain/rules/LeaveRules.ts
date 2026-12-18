import type { WorkingCalendar } from '../calendar/WorkingCalendar';
import type { Absence } from '../model/Absence';
import { addDays, daysBetween, fromParts, isoWeekday, monthOf, yearOf, type IsoDate } from '../time/IsoDate';

/**
 * Règles de la convention collective IDCC 3239 (assistants maternels) utilisées par l'appli.
 * Les congés se comptent en jours ouvrables : du lundi au samedi, hors jours fériés.
 */
export const ANNUAL_LEAVE_DAYS = 30;
/** Code du travail : le congé principal ne peut dépasser 24 jours ouvrables d'affilée. */
export const MAX_CONSECUTIVE_LEAVE_DAYS = 24;
/** CCN art. 105 : enfant malade avec certificat, non payé dans la limite de 5 jours sur 12 mois. */
export const UNPAID_SICK_DAYS_LIMIT = 5;
/** CCN art. 105 : au-delà de 14 jours calendaires consécutifs, payer ou rompre le contrat. */
export const LONG_SICKNESS_CALENDAR_DAYS = 14;

export function countWorkableDays(from: IsoDate, to: IsoDate, calendar: WorkingCalendar): number {
  return daysBetween(from, to).filter((d) => isoWeekday(d) !== 7 && calendar.holidayOn(d) === undefined).length;
}

/** Jours d'accueil (lundi → vendredi hors fériés) couverts par la période. */
export function countCareDays(from: IsoDate, to: IsoDate, calendar: WorkingCalendar): number {
  return daysBetween(from, to).filter((d) => calendar.isWorkingDay(d)).length;
}

/** Année de congés en cours : du 1er juin au 31 mai (CCN art. 48.1.1.1). */
export function leaveYearOf(today: IsoDate): { from: IsoDate; to: IsoDate } {
  const startYear = monthOf(today) >= 6 ? yearOf(today) : yearOf(today) - 1;
  return { from: fromParts(startYear, 6, 1), to: fromParts(startYear + 1, 5, 31) };
}

/** Les dates de congés se fixent d'un commun accord au plus tard le 1er mars (CCN art. 102.1.1). */
export function isLeaveDateDeadlineNear(today: IsoDate): boolean {
  return monthOf(today) <= 2 || today === fromParts(yearOf(today), 3, 1);
}

export function exceedsConsecutiveLeave(absence: Absence, calendar: WorkingCalendar): boolean {
  return absence.kind === 'nannyLeave' && countWorkableDays(absence.from, absence.to, calendar) > MAX_CONSECUTIVE_LEAVE_DAYS;
}

/** Jours ouvrables de congés posés par la nounou sur l'année de congés en cours. */
export function nannyLeaveDaysTaken(absences: readonly Absence[], today: IsoDate, calendar: WorkingCalendar): number {
  const year = leaveYearOf(today);
  return absences
    .filter((a) => a.kind === 'nannyLeave')
    .reduce((sum, a) => {
      const from = a.from > year.from ? a.from : year.from;
      const to = a.to < year.to ? a.to : year.to;
      return from <= to ? sum + countWorkableDays(from, to, calendar) : sum;
    }, 0);
}

/**
 * Jours d'accueil manqués pour maladie (absences courtes) sur les 12 derniers mois.
 * La CCN compte depuis la date anniversaire de l'embauche ; sans cette date, on prend
 * 12 mois glissants jusqu'à aujourd'hui, absences déjà prévues comprises.
 */
export function shortSickDays(absences: readonly Absence[], today: IsoDate, calendar: WorkingCalendar): number {
  const windowStart = addDays(today, -364);
  return absences
    .filter((a) => a.kind === 'childSick' && daysBetween(a.from, a.to).length < LONG_SICKNESS_CALENDAR_DAYS)
    .reduce((sum, a) => {
      const from = a.from > windowStart ? a.from : windowStart;
      return from <= a.to ? sum + countCareDays(from, a.to, calendar) : sum;
    }, 0);
}
