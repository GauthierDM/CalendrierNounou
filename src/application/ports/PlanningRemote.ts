import type { Absence } from '../../domain/model/Absence';
import type { Member } from '../../domain/model/Member';
import type { PlanningNotification } from '../../domain/model/PlanningNotification';
import type { Shift } from '../../domain/model/Shift';
import type { PushSubscriptionData } from './PushChannel';

/** Tout ce que ce téléphone a le droit de voir du foyer. */
export interface HouseholdSnapshot {
  readonly selfId: string;
  readonly members: readonly Member[];
  readonly shifts: readonly Shift[];
  readonly absences: readonly Absence[];
  readonly notifications: readonly PlanningNotification[];
}

/** Un changement local en attente d'envoi au serveur. */
export type PendingChange =
  | { readonly entity: 'member'; readonly op: 'upsert'; readonly value: Member }
  | { readonly entity: 'shift'; readonly op: 'upsert'; readonly value: Shift }
  | { readonly entity: 'shift'; readonly op: 'delete'; readonly id: string }
  | { readonly entity: 'absence'; readonly op: 'upsert'; readonly value: Absence }
  | { readonly entity: 'absence'; readonly op: 'delete'; readonly id: string }
  | { readonly entity: 'notification'; readonly op: 'upsert'; readonly value: PlanningNotification }
  | { readonly entity: 'notification'; readonly op: 'markAllRead'; readonly recipientId: string };

export interface JoinCode {
  readonly memberId: string;
  readonly code: string;
}

/** Le serveur partagé (Supabase) vu par l'application. */
export interface PlanningRemote {
  /** Ce téléphone est-il déjà rattaché à un foyer en ligne ? */
  isLinked(): boolean;
  /** Crée le foyer sur le serveur et l'affiche sur ce téléphone. Renvoie son identifiant. */
  createHousehold(members: readonly Member[], selfId: string): Promise<string>;
  /** Rattache ce téléphone à une famille (une nounou peut en avoir plusieurs). */
  joinWithCode(code: string): Promise<string>;
  fetchSnapshot(): Promise<HouseholdSnapshot>;
  /** Rejette une RemoteRejection si le serveur refuse définitivement le changement. */
  push(change: PendingChange): Promise<void>;
  joinCodes(): Promise<JoinCode[]>;
  regenerateJoinCode(memberId: string): Promise<string>;
  /** Enregistre ce téléphone pour recevoir les notifications du membre. */
  savePushSubscription(memberId: string, subscription: PushSubscriptionData): Promise<void>;
  /** Appelle listener à chaque changement fait depuis un autre téléphone. Renvoie la désinscription. */
  onRemoteChange(listener: () => void): () => void;
}

/** Refus définitif (droits, contrainte) : inutile de renvoyer le changement. */
export class RemoteRejection extends Error {
  public override readonly name = 'RemoteRejection';
}
