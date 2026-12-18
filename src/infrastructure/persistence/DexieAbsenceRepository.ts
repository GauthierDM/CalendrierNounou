import type { AbsenceRepository } from '../../application/ports/AbsenceRepository';
import type { Absence } from '../../domain/model/Absence';
import type { IsoDate } from '../../domain/time/IsoDate';
import type { NounouDatabase } from './NounouDatabase';

export class DexieAbsenceRepository implements AbsenceRepository {
  private readonly db: NounouDatabase;

  public constructor(db: NounouDatabase) {
    this.db = db;
  }

  public findOverlapping(from: IsoDate, to: IsoDate): Promise<Absence[]> {
    // Chevauchement : début ≤ fin de période ET fin ≥ début de période.
    return this.db.absences.where('from').belowOrEqual(to).filter((a) => a.to >= from).toArray();
  }

  public async save(absence: Absence): Promise<void> {
    await this.db.absences.put(absence);
  }

  public async delete(id: string): Promise<void> {
    await this.db.absences.delete(id);
  }
}
