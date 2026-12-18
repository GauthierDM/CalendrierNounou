import { PAY_MINIMUMS, type PaySettings } from '../model/PaySettings';

/** Une semaine attribuée au mois, et chaque journée travaillée du mois (en minutes). */
export interface MonthWork {
  readonly weekMinutes: readonly number[];
  readonly dayMinutes: readonly number[];
  /** Jours d'accueil du mois (lundi → vendredi hors fériés). */
  readonly careDays: number;
  /** Jours d'accueil non payés : enfant malade avec certificat (art. 105). */
  readonly unpaidDays: number;
  /** Jours ouvrables de congés payés pris par la nounou dans le mois. */
  readonly paidLeaveDays: number;
}

export interface PayEstimate {
  /** Salaire mensualisé : taux × heures du contrat × semaines / 12. */
  readonly baseSalary: number;
  readonly unpaidHours: number;
  /** Retenue : mensualisé × heures d'absence / heures prévues dans le mois. */
  readonly absenceDeduction: number;
  readonly complementaryHours: number;
  readonly complementaryPay: number;
  readonly majoredHours: number;
  readonly majoredPay: number;
  readonly grossSalary: number;
  readonly maintenance: number;
  readonly meals: number;
  /** Salaire brut + indemnités (entretien, repas), sans congés payés. */
  readonly total: number;
  /**
   * Congés payés pris dans le mois, en maintien de salaire : mensualisé / 26 par jour ouvrable (DREETS BFC 2026).
   * 52 semaines : ils remplacent le salaire, donc déjà compris. 46 semaines ou moins : versés en plus,
   * au fur et à mesure de la prise (le versement de 10 % chaque mois est interdit).
   * La comparaison avec le 1/10e se fait sur l'année (1er juin – 31 mai).
   */
  readonly paidLeave: number;
  readonly paidLeaveIncluded: boolean;
  readonly totalWithPaidLeave: number;
  /** Salaire net estimé : brut × (1 − taux salarial). */
  readonly netSalary: number;
  /** Net + indemnités (non soumises aux cotisations), sans puis avec congés payés. */
  readonly netTotal: number;
  readonly netTotalWithPaidLeave: number;
}

/**
 * Part salariale approximative (taux Pajemploi/URSSAF 2023-2024, hors Alsace-Moselle) :
 * vieillesse 7,30 %, CSG-CRDS 9,65 % sur 98,25 %, IRCEM retraite 3,15 % + CEG 0,86 %, prévoyance 1,04 %.
 * « Chiffre magique » des assistantes maternelles : net = brut × 0,7812 (cohérent avec la fiche DREETS 2026 :
 * 4,20 € brut = 3,28 € net). Hors Alsace-Moselle. Le net réel est celui de Pajemploi.
 */
export const EMPLOYEE_CONTRIBUTION_RATE = 0.2188;

const WEEKLY_CONVENTIONAL_HOURS = 45;
const round2 = (value: number): number => Math.round(value * 100) / 100;

/**
 * Estimation du mois (hors régularisation annuelle) :
 * - absence d'enfant malade : retenue = mensualisé × heures d'absence / heures prévues du mois ;
 * - heures complémentaires : au-delà du contrat jusqu'à 45 h, au taux normal (art. 110.2, sauf contrat) ;
 * - heures majorées : au-delà de 45 h, taux × (1 + majoration) (art. 110.1) ; si le contrat dépasse 45 h,
 *   seule la majoration s'ajoute pour les heures contractuelles déjà mensualisées ;
 * - entretien : proratisé sur 9 h, jamais moins de 2,65 € par jour (URSSAF).
 */
export function estimatePay(settings: PaySettings, work: MonthWork): PayEstimate {
  const baseSalary = round2((settings.hourlyGross * settings.contractHoursPerWeek * settings.weeksPerYear) / 12);
  // Une journée d'accueil = heures du contrat réparties sur 5 jours.
  const hoursPerDay = settings.contractHoursPerWeek / 5;
  const unpaidHours = work.unpaidDays * hoursPerDay;
  const expectedHours = work.careDays * hoursPerDay;
  const absenceDeduction = expectedHours === 0 ? 0 : round2(Math.min(baseSalary, (baseSalary * unpaidHours) / expectedHours));
  let complementaryHours = 0;
  let majoredHours = 0;
  // Heures au-delà de 45 h qui ne sont PAS dans le contrat : ni comprises dans le mensualisé, donc payées en entier.
  let majoredOutsideContractHours = 0;
  for (const minutes of work.weekMinutes) {
    const hours = minutes / 60;
    complementaryHours += Math.max(0, Math.min(hours, WEEKLY_CONVENTIONAL_HOURS) - settings.contractHoursPerWeek);
    majoredHours += Math.max(0, hours - WEEKLY_CONVENTIONAL_HOURS);
    majoredOutsideContractHours += Math.max(0, hours - Math.max(WEEKLY_CONVENTIONAL_HOURS, settings.contractHoursPerWeek));
  }
  const complementaryPay = round2(complementaryHours * settings.hourlyGross);
  // Contrat > 45 h : les heures contractuelles au-delà de 45 h sont déjà au mensualisé, on n'ajoute que la majoration
  // (fiche technique SPAMAF n° 4) ; les heures hors contrat au-delà de 45 h sont payées au taux majoré complet.
  const majoredPay = round2(
    majoredHours * settings.hourlyGross * (settings.majorationPercent / 100) + majoredOutsideContractHours * settings.hourlyGross,
  );
  const maintenance = round2(
    work.dayMinutes.reduce((sum, minutes) => sum + Math.max(PAY_MINIMUMS.maintenanceFloor, (settings.maintenancePerDay * minutes) / (9 * 60)), 0),
  );
  const meals = round2(settings.mealPerDay * work.dayMinutes.length);
  const grossSalary = round2(baseSalary - absenceDeduction + complementaryPay + majoredPay);
  const total = round2(grossSalary + maintenance + meals);
  const paidLeaveIncluded = settings.weeksPerYear === 52;
  const paidLeave = round2((baseSalary / 26) * work.paidLeaveDays);
  const toNet = (gross: number): number => round2(gross * (1 - EMPLOYEE_CONTRIBUTION_RATE));
  const netSalary = toNet(grossSalary);
  const netTotal = round2(netSalary + maintenance + meals);
  return {
    baseSalary,
    unpaidHours: round2(unpaidHours),
    absenceDeduction,
    complementaryHours: round2(complementaryHours),
    complementaryPay,
    majoredHours: round2(majoredHours),
    majoredPay,
    grossSalary,
    maintenance,
    meals,
    total,
    paidLeave,
    paidLeaveIncluded,
    totalWithPaidLeave: paidLeaveIncluded ? total : round2(total + paidLeave),
    netSalary,
    netTotal,
    netTotalWithPaidLeave: paidLeaveIncluded ? netTotal : round2(netTotal + toNet(paidLeave)),
  };
}
