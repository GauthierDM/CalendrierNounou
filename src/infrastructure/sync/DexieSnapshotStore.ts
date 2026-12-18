import type { LocalSnapshotStore } from '../../application/ports/LocalSnapshotStore';
import type { HouseholdSnapshot } from '../../application/ports/PlanningRemote';
import type { NounouDatabase } from '../persistence/NounouDatabase';

export class DexieSnapshotStore implements LocalSnapshotStore {
  private readonly db: NounouDatabase;

  public constructor(db: NounouDatabase) {
    this.db = db;
  }

  public async replaceAll(snapshot: HouseholdSnapshot): Promise<void> {
    const { members, shifts, absences, notifications } = this.db;
    // Une seule transaction : l'écran ne voit jamais une base à moitié vide.
    await this.db.transaction('rw', [members, shifts, absences, notifications], async () => {
      await Promise.all([members.clear(), shifts.clear(), absences.clear(), notifications.clear()]);
      await Promise.all([
        members.bulkPut([...snapshot.members]),
        shifts.bulkPut([...snapshot.shifts]),
        absences.bulkPut([...snapshot.absences]),
        notifications.bulkPut([...snapshot.notifications]),
      ]);
    });
  }
}
