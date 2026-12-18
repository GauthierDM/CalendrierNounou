import { createContext } from 'react';
import type { SyncStatus } from '../application/services/HouseholdSync';
import type { Member } from '../domain/model/Member';

export interface HouseholdState {
  readonly members: readonly Member[];
  readonly me: Member;
  readonly memberById: (id: string) => Member | undefined;
  readonly refresh: () => void;
  /** Change à chaque synchronisation : les écrans rechargent leurs données. */
  readonly dataVersion: number;
  /** null en mode local (pas de serveur configuré). */
  readonly syncStatus: SyncStatus | null;
  /** Raison technique quand syncStatus vaut 'error'. */
  readonly syncError: string | null;
  /** Nom de la famille affichée, seulement si ce téléphone en suit plusieurs. */
  readonly familyLabel: string | null;
}

export const HouseholdContext = createContext<HouseholdState | null>(null);
