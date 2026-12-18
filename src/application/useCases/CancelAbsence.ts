import { DomainError } from '../../domain/DomainError';
import type { IsoDate } from '../../domain/time/IsoDate';
import type { AbsenceRepository } from '../ports/AbsenceRepository';
import type { ChangeHistory } from '../services/ChangeHistory';
import type { PlanningNotifier } from '../services/PlanningNotifier';

/** Seul l'auteur d'une absence peut l'annuler. */
export class CancelAbsence {
  private readonly absences: AbsenceRepository;
  private readonly notifier: PlanningNotifier | null;
  private readonly history: ChangeHistory | null;

  public constructor(absences: AbsenceRepository, notifier: PlanningNotifier | null = null, history: ChangeHistory | null = null) {
    this.absences = absences;
    this.notifier = notifier;
    this.history = history;
  }

  public async execute(absenceId: string, period: { from: IsoDate; to: IsoDate }, requestedBy: string): Promise<void> {
    const absence = (await this.absences.findOverlapping(period.from, period.to)).find((a) => a.id === absenceId);
    if (absence === undefined) throw new DomainError('Absence introuvable.');
    if (absence.declaredBy !== requestedBy) throw new DomainError('Seule la personne qui a déclaré cette absence peut l’annuler.');
    await this.absences.delete(absence.id);
    this.history?.record({ label: 'Absence annulée', authorId: requestedBy, undo: () => this.absences.save(absence) });
    await this.notifier?.notify(requestedBy, { kind: 'absenceCancelled', from: absence.from, to: absence.to });
  }
}
