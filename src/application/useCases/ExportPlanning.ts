import { isoDate } from '../../domain/time/IsoDate';
import type { AbsenceRepository } from '../ports/AbsenceRepository';
import type { MemberRepository } from '../ports/MemberRepository';
import type { ShiftRepository } from '../ports/ShiftRepository';

/** Sauvegarde lisible de tout le planning (membres, journées, absences). */
export class ExportPlanning {
  private readonly members: MemberRepository;
  private readonly shifts: ShiftRepository;
  private readonly absences: AbsenceRepository;

  public constructor(members: MemberRepository, shifts: ShiftRepository, absences: AbsenceRepository) {
    this.members = members;
    this.shifts = shifts;
    this.absences = absences;
  }

  public async execute(exportedAt: string): Promise<string> {
    const from = isoDate('2000-01-01');
    const to = isoDate('2100-12-31');
    const [members, shifts, absences] = await Promise.all([
      this.members.findAll(),
      this.shifts.findBetween(from, to),
      this.absences.findOverlapping(from, to),
    ]);
    return JSON.stringify({ format: 'planning-de-garde', version: 1, exportedAt, members, shifts, absences }, null, 2);
  }
}
