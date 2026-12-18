import type { SessionStore } from '../application/ports/SessionStore';

const KEY = 'planning-nounou.currentMemberId';

export class LocalStorageSessionStore implements SessionStore {
  private readonly key: string;

  /** scope : identifiant de la famille, chaque famille a son propre membre courant. */
  public constructor(scope: string | null = null) {
    this.key = scope === null ? KEY : `${KEY}.${scope}`;
  }

  public currentMemberId(): string | null {
    return localStorage.getItem(this.key);
  }

  public setCurrentMemberId(id: string): void {
    localStorage.setItem(this.key, id);
  }
}
