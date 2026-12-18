import type { ChangeLog } from '../ports/ChangeLog';
import type { LocalSnapshotStore } from '../ports/LocalSnapshotStore';
import { RemoteRejection, type PlanningRemote } from '../ports/PlanningRemote';
import type { SessionStore } from '../ports/SessionStore';

/** offline : pas de réseau ; error : réseau présent mais le serveur refuse (schéma pas à jour, droits…). */
export type SyncStatus = 'synced' | 'offline' | 'error';
type SyncListener = (status: SyncStatus) => void;

const MAX_ROUNDS = 3;

/**
 * Synchronisation simple, adaptée à un petit foyer :
 * 1. on envoie les changements locaux dans l'ordre ;
 * 2. si tout est parti, on recharge l'intégralité du foyer depuis le serveur.
 * En cas de conflit, la dernière écriture gagne.
 */
export class HouseholdSync {
  private readonly remote: PlanningRemote;
  private readonly changeLog: ChangeLog;
  private readonly local: LocalSnapshotStore;
  private readonly session: SessionStore;
  private readonly listeners = new Set<SyncListener>();
  private running: Promise<SyncStatus> | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private readonly isOnline: () => boolean;
  private lastErrorMessage: string | null = null;

  public constructor(
    remote: PlanningRemote,
    changeLog: ChangeLog,
    local: LocalSnapshotStore,
    session: SessionStore,
    isOnline: () => boolean = () => false,
  ) {
    this.isOnline = isOnline;
    this.remote = remote;
    this.changeLog = changeLog;
    this.local = local;
    this.session = session;
  }

  /** Message technique du dernier échec quand le réseau est présent (pour le diagnostic). */
  public get lastError(): string | null {
    return this.lastErrorMessage;
  }

  public subscribe(listener: SyncListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Regroupe les écritures rapprochées (copie d'une semaine…) en une seule synchronisation. */
  public requestSoon(delayMs = 400): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.run();
    }, delayMs);
  }

  /** Les appels simultanés partagent la même synchronisation en cours. */
  public run(): Promise<SyncStatus> {
    this.running ??= this.syncOnce().then((status) => {
      this.running = null;
      for (const listener of this.listeners) listener(status);
      return status;
    });
    return this.running;
  }

  private async syncOnce(): Promise<SyncStatus> {
    if (!this.remote.isLinked()) return 'synced';
    try {
      for (let round = 0; round < MAX_ROUNDS; round++) {
        await this.pushPending();
        const snapshot = await this.remote.fetchSnapshot();
        // Une saisie faite pendant le téléchargement serait écrasée : on renvoie d'abord.
        if ((await this.changeLog.pending()).length > 0) continue;
        await this.local.replaceAll(snapshot);
        this.session.setCurrentMemberId(snapshot.selfId);
        this.lastErrorMessage = null;
        return 'synced';
      }
      return 'synced';
    } catch (error) {
      if (!this.isOnline()) return 'offline';
      this.lastErrorMessage = error instanceof Error ? error.message : String(error);
      return 'error';
    }
  }

  private async pushPending(): Promise<void> {
    for (const { seq, change } of await this.changeLog.pending()) {
      try {
        await this.remote.push(change);
      } catch (error) {
        // Refus définitif (droits…) : on l'abandonne, le rechargement remet l'état du serveur.
        if (!(error instanceof RemoteRejection)) throw error;
      }
      await this.changeLog.acknowledge(seq);
    }
  }
}
