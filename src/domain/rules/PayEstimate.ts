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
   * Congés payés du mois. 52 semaines : maintien de salaire (mensualisé / 26 par jour ouvrable),
   * déjà compris dans le mensualisé. 46 semaines ou moins : 1/10e versé au fil de l'eau, en plus.
   */
  readonly paidLeave: number;
  readonly paidLeaveIncluded: boolean;
  readonly totalWithPaidLeave: number;
}

const WEEKLY_CONVENTIONAL_HOURS = 45;
const round2 = (value: number): number => Math.round(value * 100) / 100;

/**
 * Estimation du mois (hors régularisation annuelle) :
 * - absence d'enfant malade : retenue = mensualisé × heures d'absence / heures prévues du mois ;
 * - heures complémentaires : au-delà du contrat jusqu'à 45 h, au taux normal (art. 110.2, sauf contrat) ;
 * - heures majorées : au-delà de 45 h, taux × (1 + majoration) (art. 110.1) ;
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
  for (const minutes of work.weekMinutes) {
    const hours = minutes / 60;
    complementaryHours += Math.max(0, Math.min(hours, WEEKLY_CONVENTIONAL_HOURS) - settings.contractHoursPerWeek);
    majoredHours += Math.max(0, hours - WEEKLY_CONVENTIONAL_HOURS);
  }
  const complementaryPay = round2(complementaryHours * settings.hourlyGross);
  const majoredPay = round2(majoredHours * settings.hourlyGross * (1 + settings.majorationPercent / 100));
  const maintenance = round2(
    work.dayMinutes.reduce((sum, minutes) => sum + Math.max(PAY_MINIMUMS.maintenanceFloor, (settings.maintenancePerDay * minutes) / (9 * 60)), 0),
  );
  const meals = round2(settings.mealPerDay * work.dayMinutes.length);
  const grossSalary = round2(baseSalary - absenceDeduction + complementaryPay + majoredPay);
  const total = round2(grossSalary + maintenance + meals);
  const paidLeaveIncluded = settings.weeksPerYear === 52;
  const paidLeave = round2(paidLeaveIncluded ? (baseSalary / 26) * work.paidLeaveDays : grossSalary / 10);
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
  };
}
