import type { Absence } from '../../domain/model/Absence';
import type { IsoDate } from '../../domain/time/IsoDate';
import type { AbsenceRepository } from '../ports/AbsenceRepository';

export class ListAbsences {
  private readonly absences: AbsenceRepository;

  public constructor(absences: AbsenceRepository) {
    this.absences = absences;
  }

  public async execute(from: IsoDate, to: IsoDate): Promise<Absence[]> {
    return (await this.absences.findOverlapping(from, to)).sort((a, b) => (a.from < b.from ? -1 : 1));
  }
}
