import type { Shift } from '../../domain/model/Shift';
import type { IsoDate } from '../../domain/time/IsoDate';

export interface ShiftRepository {
  findBetween(from: IsoDate, to: IsoDate): Promise<Shift[]>;
  save(shift: Shift): Promise<void>;
  delete(id: string): Promise<void>;
}
