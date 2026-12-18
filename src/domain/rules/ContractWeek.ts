import type { Member } from '../model/Member';
import { CHILDMINDER_LIMITS } from './ChildminderRules';

/**
 * Heures hebdomadaires du contrat, en minutes : celles saisies par la nounou en priorité
 * (c'est son contrat), sinon par le premier parent qui les a renseignées. null si personne ne l'a fait.
 */
export function contractMinutesOf(members: readonly Member[]): number | null {
  const withSettings = members.filter((m) => m.paySettings !== undefined);
  const source = withSettings.find((m) => m.role === 'nanny') ?? withSettings[0];
  return source?.paySettings === undefined ? null : Math.round(source.paySettings.contractHoursPerWeek * 60);
}

/** Semaine qui a déjà atteint les heures du contrat : les jours vides sont du repos, pas une absence. */
export function contractReached(weekMinutes: number, contractMinutes: number | null): boolean {
  return contractMinutes !== null && contractMinutes > 0 && weekMinutes >= contractMinutes;
}

/** Heures au-delà du contrat jusqu'à 45 h, payées en plus du salaire mensualisé (art. 110.2). */
export function complementaryMinutes(weekMinutes: number, contractMinutes: number | null): number {
  if (contractMinutes === null) return 0;
  return Math.max(0, Math.min(weekMinutes, CHILDMINDER_LIMITS.weeklyConventionalMinutes) - contractMinutes);
}
