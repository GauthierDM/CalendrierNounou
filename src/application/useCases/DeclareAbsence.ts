import { DomainError } from '../../domain/DomainError';
import { createAbsence, type Absence, type AbsenceKind } from '../../domain/model/Absence';
import { WorkingCalendar } from '../../domain/calendar/WorkingCalendar';
import { exceedsConsecutiveLeave } from '../../domain/rules/LeaveRules';
import { isoDate } from '../../domain/time/IsoDate';
import type { AbsenceRepository } from '../ports/AbsenceRepository';
import type { IdGenerator } from '../ports/IdGenerator';
import type { MemberRepository } from '../ports/MemberRepository';
import type { ShiftRepository } from '../ports/ShiftRepository';
import type { ChangeHistory } from '../services/ChangeHistory';
import type { PlanningNotifier } from '../services/PlanningNotifier';

export interface DeclareAbsenceCommand {
  readonly kind: AbsenceKind;
  readonly from: string;
  readonly to: string;
  readonly declaredBy: string;
  readonly reason?: string;
}

export interface DeclareAbsenceResult {
  readonly absence: Absence;
  /** Journées de garde retirées car couvertes par l'absence. */
  readonly removedShifts: number;
  /** Plus de 24 jours ouvrables d'affilée : autorisé seulement par dérogation (Code du travail). */
  readonly longLeaveWarning: boolean;
}

export class DeclareAbsence {
  private readonly absences: AbsenceRepository;
  private readonly shifts: ShiftRepository;
  private readonly members: MemberRepository;
  private readonly ids: IdGenerator;
  private readonly notifier: PlanningNotifier | null;
  private readonly calendar: WorkingCalendar;
  private readonly history: ChangeHistory | null;

  public constructor(
    absences: AbsenceRepository,
    shifts: ShiftRepository,
    members: MemberRepository,
    ids: IdGenerator,
    notifier: PlanningNotifier | null = null,
    calendar: WorkingCalendar = new WorkingCalendar(),
    history: ChangeHistory | null = null,
  ) {
    this.absences = absences;
    this.shifts = shifts;
    this.members = members;
    this.ids = ids;
    this.notifier = notifier;
    this.calendar = calendar;
    this.history = history;
  }

  public async execute(command: DeclareAbsenceCommand): Promise<DeclareAbsenceResult> {
    const declarer = (await this.members.findAll()).find((m) => m.id === command.declaredBy);
    if (declarer === undefined) throw new DomainError('Membre introuvable.');

    const absence = createAbsence(
      {
        id: this.ids.next(),
        kind: command.kind,
        from: isoDate(command.from),
        to: isoDate(command.to),
        declaredBy: declarer.id,
        ...(command.reason !== undefined ? { reason: command.reason } : {}),
      },
      declarer.role,
    );
    if ((await this.absences.findOverlapping(absence.from, absence.to)).length > 0) {
      throw new DomainError('Une absence est déjà prévue sur cette période.');
    }

    const covered = await this.shifts.findBetween(absence.from, absence.to);
    for (const shift of covered) await this.shifts.delete(shift.id);
    await this.absences.save(absence);
    this.history?.record({
      label: 'Absence déclarée',
      authorId: declarer.id,
      undo: async () => {
        await this.absences.delete(absence.id);
        for (const shift of covered) await this.shifts.save(shift);
      },
    });
    await this.notifier?.notify(declarer.id, { kind: 'absenceDeclared', from: absence.from, to: absence.to });
    return { absence, removedShifts: covered.length, longLeaveWarning: exceedsConsecutiveLeave(absence, this.calendar) };
  }
}
