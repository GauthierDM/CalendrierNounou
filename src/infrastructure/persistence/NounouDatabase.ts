import Dexie, { type EntityTable } from 'dexie';
import type { Absence } from '../../domain/model/Absence';
import type { Member } from '../../domain/model/Member';
import type { PlanningNotification } from '../../domain/model/PlanningNotification';
import type { Shift } from '../../domain/model/Shift';
import type { PendingChange } from '../../application/ports/PlanningRemote';

export interface OutboxRow {
  readonly seq?: number;
  readonly change: PendingChange;
}

/** Base IndexedDB locale : l'appli fonctionne entièrement hors ligne. */
export class NounouDatabase extends Dexie {
  public shifts!: EntityTable<Shift, 'id'>;
  public absences!: EntityTable<Absence, 'id'>;
  public members!: EntityTable<Member, 'id'>;
  public notifications!: EntityTable<PlanningNotification, 'id'>;
  public outbox!: EntityTable<OutboxRow, 'seq'>;

  public constructor(name = 'planning-nounou') {
    super(name);
    this.version(1).stores({
      shifts: 'id, &date',
      absences: 'id, from, to',
      members: 'id, role',
    });
    this.version(2).stores({ notifications: 'id, recipientId, createdAt' });
    // v3 : changements en attente d'envoi au serveur.
    this.version(3).stores({ outbox: '++seq' });
  }
}
