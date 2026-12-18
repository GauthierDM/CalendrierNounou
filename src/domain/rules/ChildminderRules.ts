import { shiftDurationMinutes, type Shift } from '../model/Shift';

/**
 * Règles de durée du travail d'une assistante maternelle
 * (convention collective des particuliers employeurs, cf. service-public.gouv.fr F838) :
 * - 45 h par semaine : au-delà, accord écrit de la salariée ;
 * - 48 h maximum par semaine (moyenne sur 4 mois, contrôlée ici semaine par semaine, plus prudent) ;
 * - 11 h de repos consécutives entre deux journées.
 */
export const CHILDMINDER_LIMITS = {
  weeklyAgreementMinutes: 45 * 60,
  weeklyMaxMinutes: 48 * 60,
  dailyRestMinutes: 11 * 60,
} as const;

export type WorkTimeAlert =
  | { readonly kind: 'needsWrittenAgreement'; readonly weekMinutes: number }
  | { readonly kind: 'weeklyMaxExceeded'; readonly weekMinutes: number }
  | { readonly kind: 'dailyRestTooShort'; readonly afterShiftId: string; readonly restMinutes: number };

const MINUTES_PER_DAY = 24 * 60;

/** Analyse les journées d'une même semaine (lundi → dimanche). */
export function evaluateWeek(shifts: readonly Shift[]): WorkTimeAlert[] {
  const alerts: WorkTimeAlert[] = [];
  const weekMinutes = shifts.reduce((sum, s) => sum + shiftDurationMinutes(s), 0);

  if (weekMinutes > CHILDMINDER_LIMITS.weeklyMaxMinutes) {
    alerts.push({ kind: 'weeklyMaxExceeded', weekMinutes });
  } else if (weekMinutes > CHILDMINDER_LIMITS.weeklyAgreementMinutes) {
    alerts.push({ kind: 'needsWrittenAgreement', weekMinutes });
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

/** 48 h et repos de 11 h : plafonds légaux, la saisie est refusée. 45 h : simple avertissement. */
export function isBlocking(alert: WorkTimeAlert): boolean {
  return alert.kind !== 'needsWrittenAgreement';
}

export function describeAlert(alert: WorkTimeAlert): string {
  const hours = (minutes: number) => `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')}`;
  switch (alert.kind) {
    case 'weeklyMaxExceeded':
      return `${hours(alert.weekMinutes)} sur la semaine : le maximum légal est de 48 h.`;
    case 'needsWrittenAgreement':
      return `${hours(alert.weekMinutes)} sur la semaine. Au-delà de 45 h, il faut l'accord écrit de la nounou.`;
    case 'dailyRestTooShort':
      return `Seulement ${hours(alert.restMinutes)} de repos entre deux journées : il en faut 11 h minimum.`;
  }
}

/**
 * Évalue la semaine telle qu'elle serait avec `candidate` (qui remplace la journée du même jour).
 * `weekShifts` doit couvrir la semaine ISO du candidat.
 */
export function evaluateWithCandidate(candidate: Shift, weekShifts: readonly Shift[]): WorkTimeAlert[] {
  return evaluateWeek([...weekShifts.filter((s) => s.date !== candidate.date), candidate]);
}
