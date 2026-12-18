import type { Absence } from '../../domain/model/Absence';
import type { IsoDate } from '../../domain/time/IsoDate';

export interface AbsenceRepository {
  /** Absences qui chevauchent la période [from, to]. */
  findOverlapping(from: IsoDate, to: IsoDate): Promise<Absence[]>;
  save(absence: Absence): Promise<void>;
  delete(id: string): Promise<void>;
}
