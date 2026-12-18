import type { ChangeLog, LoggedChange } from '../../application/ports/ChangeLog';
import type { PendingChange } from '../../application/ports/PlanningRemote';
import type { NounouDatabase } from '../persistence/NounouDatabase';

export class DexieChangeLog implements ChangeLog {
  private readonly db: NounouDatabase;
  /** Prévenu à chaque nouveau changement (pour déclencher l'envoi). */
  public onRecorded: () => void = () => undefined;

  public constructor(db: NounouDatabase) {
    this.db = db;
  }

  public async record(change: PendingChange): Promise<void> {
    await this.db.outbox.add({ change });
    this.onRecorded();
  }

  public async pending(): Promise<LoggedChange[]> {
    const rows = await this.db.outbox.orderBy('seq').toArray();
    return rows.flatMap((row) => (row.seq === undefined ? [] : [{ seq: row.seq, change: row.change }]));
  }

  public async acknowledge(seq: number): Promise<void> {
    await this.db.outbox.delete(seq);
  }
}
