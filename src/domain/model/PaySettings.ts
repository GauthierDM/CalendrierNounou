import { DomainError } from '../DomainError';

/** Éléments du contrat saisis par chaque membre pour estimer le salaire. */
export interface PaySettings {
  /** Salaire horaire brut (€). */
  readonly hourlyGross: number;
  /** Heures prévues au contrat par semaine. */
  readonly contractHoursPerWeek: number;
  /** Semaines d'accueil par an : 52, ou 46 et moins (art. 97.1). */
  readonly weeksPerYear: number;
  /** Majoration des heures au-delà de 45 h (%), au moins 10 (art. 110.1). */
  readonly majorationPercent: number;
  /** Indemnité d'entretien pour une journée de 9 h (€). */
  readonly maintenancePerDay: number;
  /** Indemnité de repas par jour d'accueil (€), 0 si la famille fournit les repas. */
  readonly mealPerDay: number;
  readonly updatedAt: string;
}

/**
 * Minimums en vigueur au 1er décembre 2026 :
 * - salaire : avenant n° 10 du 5 février 2026 (4,20 € brut, 4,37 € avec le titre AM-AP) ;
 * - entretien : URSSAF, 3,96 € pour 9 h, proratisable, jamais moins de 2,65 €.
 */
export const PAY_MINIMUMS = {
  hourlyGross: 4.2,
  hourlyGrossAmAp: 4.37,
  majorationPercent: 10,
  maintenanceFor9Hours: 3.96,
  maintenanceFloor: 2.65,
} as const;

export type PayField = Exclude<keyof PaySettings, 'updatedAt'>;

export const PAY_FIELD_LABELS: Readonly<Record<PayField, string>> = {
  hourlyGross: 'Salaire horaire brut',
  contractHoursPerWeek: 'Heures par semaine au contrat',
  weeksPerYear: 'Semaines par an',
  majorationPercent: 'Majoration au-delà de 45 h (%)',
  maintenancePerDay: 'Indemnité d’entretien pour 9 h',
  mealPerDay: 'Indemnité de repas par jour',
};

export function createPaySettings(props: PaySettings): PaySettings {
  const finite = Object.values(props).every((v) => typeof v === 'string' || (Number.isFinite(v) && v >= 0));
  if (!finite) throw new DomainError('Les montants doivent être des nombres positifs.');
  if (props.hourlyGross < PAY_MINIMUMS.hourlyGross) {
    throw new DomainError(`Le salaire horaire brut ne peut pas être inférieur à ${euros(PAY_MINIMUMS.hourlyGross)} (avenant n° 10 du 5 février 2026).`);
  }
  if (props.contractHoursPerWeek <= 0 || props.contractHoursPerWeek > 48) throw new DomainError('Les heures du contrat doivent être comprises entre 1 et 48 par semaine.');
  if (props.weeksPerYear !== 52 && (props.weeksPerYear < 1 || props.weeksPerYear > 46)) {
    throw new DomainError('Semaines par an : 52, ou 46 et moins (art. 97.1).');
  }
  if (props.majorationPercent < PAY_MINIMUMS.majorationPercent) throw new DomainError('La majoration au-delà de 45 h est d’au moins 10 % (art. 110.1).');
  if (props.maintenancePerDay < PAY_MINIMUMS.maintenanceFor9Hours) {
    throw new DomainError(`L’indemnité d’entretien ne peut pas être inférieure à ${euros(PAY_MINIMUMS.maintenanceFor9Hours)} pour 9 h (URSSAF).`);
  }
  return props;
}

export const euros = (amount: number): string =>
  new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(amount);
