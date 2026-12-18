import { DomainError } from '../DomainError';
import type { IsoDate } from '../time/IsoDate';
import type { MemberRole } from './Member';

/**
 * nannyLeave : congés déclarés par la nounou elle-même.
 * childSick : enfant malade avec certificat (non payé dans la limite de 5 jours, CCN art. 105).
 * childAbsence : absence pour convenance des parents (payée).
 * familyClosure : fermeture décidée par les parents (payée).
 */
export type AbsenceKind = 'nannyLeave' | 'childSick' | 'childAbsence' | 'familyClosure';

export const ABSENCE_LABELS: Record<AbsenceKind, string> = {
  nannyLeave: 'Congés de la nounou',
  childSick: 'Enfant malade (certificat)',
  childAbsence: "Absence de l'enfant (convenance)",
  familyClosure: 'Fermeture des parents',
};

/** Libellé du choix dans le formulaire (boutons côte à côte). */
export const ABSENCE_CHOICE_LABELS: Record<AbsenceKind, string> = {
  nannyLeave: 'Congés',
  childSick: 'Malade',
  childAbsence: 'Convenance',
  familyClosure: 'Fermeture',
};

/** Libellé court affiché dans la case du calendrier. */
export const ABSENCE_SHORT_LABELS: Record<AbsenceKind, string> = {
  nannyLeave: 'Congé',
  childSick: 'Malade',
  childAbsence: 'Absent',
  familyClosure: 'Fermé',
};

const KINDS_BY_ROLE: Record<MemberRole, readonly AbsenceKind[]> = {
  nanny: ['nannyLeave'],
  parent: ['childSick', 'childAbsence', 'familyClosure'],
};

export function absenceKindsFor(role: MemberRole): readonly AbsenceKind[] {
  return KINDS_BY_ROLE[role];
}

export interface Absence {
  readonly id: string;
  readonly kind: AbsenceKind;
  readonly from: IsoDate;
  readonly to: IsoDate;
  readonly declaredBy: string;
  readonly reason?: string;
}

export function createAbsence(props: Absence, declarerRole: MemberRole): Absence {
  if (props.to < props.from) {
    throw new DomainError('La date de fin doit être après la date de début.');
  }
  if (!KINDS_BY_ROLE[declarerRole].includes(props.kind)) {
    throw new DomainError(
      declarerRole === 'parent' ? 'Seule la nounou peut déclarer ses congés.' : 'Seuls les parents peuvent déclarer ce type d’absence.',
    );
  }
  const reason = props.reason?.trim();
  const { reason: _ignored, ...rest } = props;
  return reason ? { ...rest, reason } : rest;
}

/**
 * Les congés de la nounou ne s'annulent que par elle ; les absences de l'enfant et les fermetures,
 * par n'importe quel parent (l'un peut corriger ce que l'autre a déclaré).
 */
export function canCancelAbsence(absence: Absence, member: { readonly id: string; readonly role: MemberRole }): boolean {
  return absence.kind === 'nannyLeave' ? absence.declaredBy === member.id : member.role === 'parent';
}

export function absenceCovers(absence: Absence, date: IsoDate): boolean {
  return absence.from <= date && date <= absence.to;
}
