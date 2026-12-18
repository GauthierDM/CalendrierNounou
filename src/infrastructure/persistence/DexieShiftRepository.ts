import type { ShiftRepository } from '../../application/ports/ShiftRepository';
import type { Shift } from '../../domain/model/Shift';
import type { IsoDate } from '../../domain/time/IsoDate';
import type { NounouDatabase } from './NounouDatabase';

export class DexieShiftRepository implements ShiftRepository {
  private readonly db: NounouDatabase;

  public constructor(db: NounouDatabase) {
    this.db = db;
  }

  public findBetween(from: IsoDate, to: IsoDate): Promise<Shift[]> {
    return this.db.shifts.where('date').between(from, to, true, true).sortBy('date');
  }

  public async save(shift: Shift): Promise<void> {
    await this.db.shifts.put(shift);
  }

  public async delete(id: string): Promise<void> {
    await this.db.shifts.delete(id);
  }
}
