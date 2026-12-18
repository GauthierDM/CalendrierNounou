import { shiftDurationMinutes, type Shift } from '../model/Shift';
import { addDays, startOfIsoWeek, type IsoDate } from '../time/IsoDate';

/**
 * Durée du travail d'une assistante maternelle, CCN IDCC 3239, socle spécifique :
 * - art. 96.1 : repos quotidien d'au moins 11 h consécutives ;
 * - art. 96.2 / 96.4 / 110.1 : 45 h par semaine ; au-delà, heures majorées (au moins +10 %) ;
 * - art. 96.3 : 48 h maximum par semaine, calculées sur une moyenne de 4 mois.
 */
export const CHILDMINDER_LIMITS = {
  weeklyConventionalMinutes: 45 * 60,
  weeklyMaxMinutes: 48 * 60,
  dailyRestMinutes: 11 * 60,
  /** 4 mois ≈ 17 semaines. */
  averageWindowWeeks: 17,
} as const;

export type WorkTimeAlert =
  | { readonly kind: 'majoredHours'; readonly weekMinutes: number }
  | { readonly kind: 'weekAbove48'; readonly weekMinutes: number }
  | { readonly kind: 'averageMaxExceeded'; readonly averageMinutes: number; readonly windowStart: IsoDate }
  | { readonly kind: 'dailyRestTooShort'; readonly afterShiftId: string; readonly restMinutes: number };

const MINUTES_PER_DAY = 24 * 60;

const totalMinutes = (shifts: readonly Shift[]): number => shifts.reduce((sum, s) => sum + shiftDurationMinutes(s), 0);

/** Alertes propres à une semaine (lundi → dimanche) : seuils hebdomadaires et repos quotidien. */
export function evaluateWeek(shifts: readonly Shift[]): WorkTimeAlert[] {
  const alerts: WorkTimeAlert[] = [];
  const weekMinutes = totalMinutes(shifts);

  if (weekMinutes > CHILDMINDER_LIMITS.weeklyMaxMinutes) {
    alerts.push({ kind: 'weekAbove48', weekMinutes });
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

/** Période de shifts à charger pour la moyenne de la semaine de `day` : les 16 semaines d'avant et elle-même. */
export function averageWindowAround(day: IsoDate): { readonly from: IsoDate; readonly to: IsoDate } {
  const monday = startOfIsoWeek(day);
  return { from: addDays(monday, -(CHILDMINDER_LIMITS.averageWindowWeeks - 1) * 7), to: addDays(monday, 6) };
}

/**
 * Moyenne de 4 mois (art. 96.3) : fenêtre glissante des 17 semaines qui se terminent par la semaine
 * de `day`. Seules les semaines travaillées comptent, sinon des congés feraient baisser la moyenne.
 * Sans historique, la semaine compte seule : 48 h au plus, par prudence.
 */
export function evaluateFourMonthAverage(day: IsoDate, shifts: readonly Shift[]): WorkTimeAlert | null {
  const { from, to } = averageWindowAround(day);
  const minutesByMonday = new Map<IsoDate, number>();
  for (const s of shifts) {
    if (s.date < from || s.date > to) continue;
    const monday = startOfIsoWeek(s.date);
    minutesByMonday.set(monday, (minutesByMonday.get(monday) ?? 0) + shiftDurationMinutes(s));
  }
  const worked = [...minutesByMonday.values()].filter((m) => m > 0);
  if (worked.length === 0) return null;
  const averageMinutes = Math.round(worked.reduce((a, b) => a + b, 0) / worked.length);
  return averageMinutes > CHILDMINDER_LIMITS.weeklyMaxMinutes ? { kind: 'averageMaxExceeded', averageMinutes, windowStart: from } : null;
}

/** Moyenne au-delà de 48 h et repos de moins de 11 h : plafonds légaux, la saisie est refusée. */
export function isBlocking(alert: WorkTimeAlert): boolean {
  return alert.kind === 'averageMaxExceeded' || alert.kind === 'dailyRestTooShort';
}

const hours = (minutes: number): string => `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')}`;

export function describeAlert(alert: WorkTimeAlert): string {
  switch (alert.kind) {
    case 'averageMaxExceeded':
      return `Moyenne de ${hours(alert.averageMinutes)} par semaine sur 4 mois : le maximum est de 48 h (art. 96.3).`;
    case 'weekAbove48':
      return `${hours(alert.weekMinutes)} cette semaine : possible seulement si la moyenne sur 4 mois reste sous 48 h, avec l'accord écrit de la nounou. Heures au-delà de 45 h majorées d'au moins 10 %.`;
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

/**
 * Toutes les alertes qu'entraînerait `candidate`. `shifts` doit couvrir averageWindowAround(candidate.date).
 */
export function evaluateWithCandidate(candidate: Shift, shifts: readonly Shift[]): WorkTimeAlert[] {
  const all = withCandidate(candidate, shifts);
  const monday = startOfIsoWeek(candidate.date);
  const sunday = addDays(monday, 6);
  const alerts = evaluateWeek(all.filter((s) => s.date >= monday && s.date <= sunday));
  const average = evaluateFourMonthAverage(candidate.date, all);
  return average === null ? alerts : [average, ...alerts];
}
