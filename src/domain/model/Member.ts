import { DomainError } from '../DomainError';
import type { PaySettings } from './PaySettings';

export type MemberRole = 'parent' | 'nanny';

export interface Member {
  readonly id: string;
  readonly firstName: string;
  readonly role: MemberRole;
  /** Couleur choisie dans le panel au premier lancement (hex). */
  readonly color: string;
  /** Paramètres de salaire saisis par ce membre (chacun fait son propre calcul). */
  readonly paySettings?: PaySettings;
}

/** Panel de couleurs proposé aux parents (contraste ≥ 4.5:1 sur blanc pour le texte). */
export const MEMBER_COLORS = [
  { hex: '#2F6FB0', name: 'Bleu' },
  { hex: '#1F7A8C', name: 'Pétrole' },
  { hex: '#2E7D5B', name: 'Vert' },
  { hex: '#5F7F1F', name: 'Olive' },
  { hex: '#A85F12', name: 'Ambre' },
  { hex: '#C2410C', name: 'Orange' },
  { hex: '#B42318', name: 'Rouge' },
  { hex: '#A23B72', name: 'Framboise' },
  { hex: '#6D4FB3', name: 'Violet' },
  { hex: '#475467', name: 'Ardoise' },
] as const;

export const NANNY_COLOR = '#5B4596';

const MAX_FIRST_NAME_LENGTH = 30;

export function createMember(props: Member): Member {
  const firstName = props.firstName.trim();
  if (firstName.length === 0) throw new DomainError('Le prénom est obligatoire.');
  if (firstName.length > MAX_FIRST_NAME_LENGTH) throw new DomainError(`Le prénom ne doit pas dépasser ${MAX_FIRST_NAME_LENGTH} caractères.`);
  if (props.role === 'parent' && !MEMBER_COLORS.some((c) => c.hex === props.color)) {
    throw new DomainError('Couleur inconnue.');
  }
  return { ...props, firstName };
}

/** Première couleur du panel que personne n'utilise encore. */
export function firstFreeColor(taken: readonly string[]): string {
  return (MEMBER_COLORS.find((c) => !taken.includes(c.hex)) ?? MEMBER_COLORS[0]).hex;
}
