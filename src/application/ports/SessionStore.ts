/** Mémorise quel membre du foyer utilise cet appareil. */
export interface SessionStore {
  currentMemberId(): string | null;
  setCurrentMemberId(id: string): void;
}
