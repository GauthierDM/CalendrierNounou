export type PushPermission = 'granted' | 'denied' | 'default' | 'unsupported';

/** Abonnement Web Push d'un téléphone (ce qu'il faut au serveur pour le faire sonner). */
export interface PushSubscriptionData {
  readonly endpoint: string;
  readonly p256dh: string;
  readonly auth: string;
}

/** Les notifications du système (téléphone), vues par l'application. */
export interface PushChannel {
  permission(): PushPermission;
  /** Demande l'autorisation puis abonne ce téléphone. Rejette si l'utilisateur refuse. */
  subscribe(): Promise<PushSubscriptionData>;
}
