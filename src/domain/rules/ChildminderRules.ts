import { shiftDurationMinutes, type Shift } from '../model/Shift';
import { addDays, startOfIsoWeek, type IsoDate } from '../time/IsoDate';

/**
 * Durée du travail d'une assistante maternelle, CCN IDCC 3239, socle spécifique :
 * - art. 96.1 : repos quotidien d'au moins 11 h consécutives ;
 * - art. 96.2 / 96.4 / 110.1 : 45 h par semaine ; au-delà, heures majorées (au moins +10 %) ;
 * - art. 96.3 : 48 h maximum par semaine en moyenne sur 4 mois. Choix du foyer, plus strict :
 *   48 h maximum chaque semaine, sans moyenne.
 */
export const CHILDMINDER_LIMITS = {
  weeklyConventionalMinutes: 45 * 60,
  weeklyMaxMinutes: 48 * 60,
  dailyRestMinutes: 11 * 60,
} as const;

export type WorkTimeAlert =
  | { readonly kind: 'majoredHours'; readonly weekMinutes: number }
  | { readonly kind: 'weeklyMaxExceeded'; readonly weekMinutes: number }
  | { readonly kind: 'dailyRestTooShort'; readonly afterShiftId: string; readonly restMinutes: number };

const MINUTES_PER_DAY = 24 * 60;

const totalMinutes = (shifts: readonly Shift[]): number => shifts.reduce((sum, s) => sum + shiftDurationMinutes(s), 0);

/** Alertes propres à une semaine (lundi → dimanche) : seuils hebdomadaires et repos quotidien. */
export function evaluateWeek(shifts: readonly Shift[]): WorkTimeAlert[] {
  const alerts: WorkTimeAlert[] = [];
  const weekMinutes = totalMinutes(shifts);

  if (weekMinutes > CHILDMINDER_LIMITS.weeklyMaxMinutes) {
    alerts.push({ kind: 'weeklyMaxExceeded', weekMinutes });
  } else if (weekMinutes > CHILDMINDER_LIMITS.weeklyConventionalMinutes) {
    alerts.push({ kind: 'majoredHours', weekMinutes });
  }

  const sorted = [...shifts].sort((a, b) => (a.date === b.date ? a.start - b.start : a.date < b.date ? -1 : 1));
  for (let i = 1; i < sorted.length; i++) {
    const previous = sorted[i - 1];
    const current = sorted[i];
    if (previous === undefined || current === undefined) continue;
    const dayGap = Math.round((Date.parse(current.date) - Date.parse(previous.date)) / 86_400_000);
    const restMinutes = dayGap * MINUTES_PER_DAY + current.start - previous.end;
    if (restMinutes < CHILDMINDER_LIMITS.dailyRestMinutes) {
      alerts.push({ kind: 'dailyRestTooShort', afterShiftId: previous.id, restMinutes });
    }
  }
  return alerts;
}

/** Semaine (lundi → dimanche) de `day` : les shifts à charger pour contrôler une saisie. */
export function weekAround(day: IsoDate): { readonly from: IsoDate; readonly to: IsoDate } {
  const monday = startOfIsoWeek(day);
  return { from: monday, to: addDays(monday, 6) };
}

/** Plus de 48 h dans la semaine et repos de moins de 11 h : la saisie est refusée. */
export function isBlocking(alert: WorkTimeAlert): boolean {
  return alert.kind === 'weeklyMaxExceeded' || alert.kind === 'dailyRestTooShort';
}

const hours = (minutes: number): string => `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')}`;

export function describeAlert(alert: WorkTimeAlert): string {
  switch (alert.kind) {
    case 'weeklyMaxExceeded':
      return `${hours(alert.weekMinutes)} sur la semaine : le maximum est de 48 h par semaine.`;
    case 'majoredHours':
      return `${hours(alert.weekMinutes)} cette semaine : les heures au-delà de 45 h sont majorées d'au moins 10 % (art. 110.1).`;
    case 'dailyRestTooShort':
      return `Seulement ${hours(alert.restMinutes)} de repos entre deux journées : il en faut 11 h minimum (art. 96.1).`;
  }
}

/** Remplace la journée du même jour par `candidate`. */
export function withCandidate(candidate: Shift, shifts: readonly Shift[]): Shift[] {
  return [...shifts.filter((s) => s.date !== candidate.date), candidate];
}

/** Toutes les alertes qu'entraînerait `candidate`. `shifts` doit couvrir weekAround(candidate.date). */
export function evaluateWithCandidate(candidate: Shift, shifts: readonly Shift[]): WorkTimeAlert[] {
  const { from, to } = weekAround(candidate.date);
  return evaluateWeek(withCandidate(candidate, shifts).filter((s) => s.date >= from && s.date <= to));
}
