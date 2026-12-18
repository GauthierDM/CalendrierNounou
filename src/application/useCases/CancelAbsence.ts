import { DomainError } from '../../domain/DomainError';
import { canCancelAbsence } from '../../domain/model/Absence';
import type { MemberRole } from '../../domain/model/Member';
import type { IsoDate } from '../../domain/time/IsoDate';
import type { AbsenceRepository } from '../ports/AbsenceRepository';
import type { ChangeHistory } from '../services/ChangeHistory';
import type { PlanningNotifier } from '../services/PlanningNotifier';

/** Congés : la nounou seule ; absences de l'enfant et fermetures : n'importe quel parent. */
export class CancelAbsence {
  private readonly absences: AbsenceRepository;
  private readonly notifier: PlanningNotifier | null;
  private readonly history: ChangeHistory | null;

  public constructor(absences: AbsenceRepository, notifier: PlanningNotifier | null = null, history: ChangeHistory | null = null) {
    this.absences = absences;
    this.notifier = notifier;
    this.history = history;
  }

  public async execute(absenceId: string, period: { from: IsoDate; to: IsoDate }, requester: { readonly id: string; readonly role: MemberRole }): Promise<void> {
    const requestedBy = requester.id;
    const absence = (await this.absences.findOverlapping(period.from, period.to)).find((a) => a.id === absenceId);
    if (absence === undefined) throw new DomainError('Absence introuvable.');
    if (!canCancelAbsence(absence, requester)) {
      throw new DomainError(absence.kind === 'nannyLeave' ? 'Seule la nounou peut annuler ses congés.' : 'Seuls les parents peuvent annuler cette absence.');
    }
    await this.absences.delete(absence.id);
    this.history?.record({ label: 'Absence annulée', authorId: requestedBy, undo: () => this.absences.save(absence) });
    await this.notifier?.notify(requestedBy, { kind: 'absenceCancelled', from: absence.from, to: absence.to });
  }
}
