import { DomainError } from '../../domain/DomainError';
import type { WorkingCalendar } from '../../domain/calendar/WorkingCalendar';
import { createShift, type Shift } from '../../domain/model/Shift';
import { assertWithinAvailability } from '../../domain/rules/AvailabilityRules';
import { weekAround, describeAlert, evaluateWithCandidate, isBlocking, type WorkTimeAlert } from '../../domain/rules/ChildminderRules';
import { isoDate } from '../../domain/time/IsoDate';
import { parseTimeOfDay } from '../../domain/time/TimeOfDay';
import type { AbsenceRepository } from '../ports/AbsenceRepository';
import type { IdGenerator } from '../ports/IdGenerator';
import type { ShiftRepository } from '../ports/ShiftRepository';
import type { ChangeHistory } from '../services/ChangeHistory';
import type { PlanningNotifier } from '../services/PlanningNotifier';

export interface PlanShiftCommand {
  readonly date: string;
  readonly start: string;
  readonly end: string;
  readonly authorId: string;
  readonly note?: string;
}

export interface PlanShiftResult {
  readonly shift: Shift;
  /** Alertes non bloquantes (ex. plus de 45 h : accord écrit nécessaire). */
  readonly warnings: readonly WorkTimeAlert[];
}

/**
 * Saisie d'une journée de garde : jour ouvré, pas d'absence, une journée par date,
 * disponibilités de la nounou et plafonds légaux (48 h par semaine, 11 h de repos) respectés.
 */
export class PlanShift {
  private readonly shifts: ShiftRepository;
  private readonly absences: AbsenceRepository;
  private readonly calendar: WorkingCalendar;
  private readonly ids: IdGenerator;
  private readonly notifier: PlanningNotifier | null;
  private readonly history: ChangeHistory | null;

  public constructor(
    shifts: ShiftRepository,
    absences: AbsenceRepository,
    calendar: WorkingCalendar,
    ids: IdGenerator,
    notifier: PlanningNotifier | null = null,
    history: ChangeHistory | null = null,
  ) {
    this.shifts = shifts;
    this.absences = absences;
    this.calendar = calendar;
    this.ids = ids;
    this.notifier = notifier;
    this.history = history;
  }

  public async execute(command: PlanShiftCommand): Promise<PlanShiftResult> {
    const date = isoDate(command.date);
    const kind = this.calendar.kindOf(date);
    if (kind === 'weekend') throw new DomainError('Impossible de saisir une journée le week-end.');
    if (kind === 'holiday') {
      throw new DomainError(`Impossible de saisir un jour férié (${this.calendar.holidayOn(date)?.name ?? ''}).`);
    }
    if ((await this.absences.findOverlapping(date, date)).length > 0) {
      throw new DomainError('Une absence est déjà prévue ce jour-là.');
    }

    const window = weekAround(date);
    const nearbyShifts = await this.shifts.findBetween(window.from, window.to);
    // Une date = une journée : on remplace l'existante plutôt que d'empiler.
    const existing = nearbyShifts.find((s) => s.date === date);
    const shift = createShift({
      id: existing?.id ?? this.ids.next(),
      date,
      start: parseTimeOfDay(command.start),
      end: parseTimeOfDay(command.end),
      authorId: command.authorId,
      ...(command.note !== undefined ? { note: command.note } : {}),
    });
    assertWithinAvailability(shift.date, shift.end);

    const alerts = evaluateWithCandidate(shift, nearbyShifts);
    const blocking = alerts.find(isBlocking);
    if (blocking !== undefined) throw new DomainError(describeAlert(blocking));

    await this.shifts.save(shift);
    this.history?.record({
      label: existing === undefined ? 'Journée ajoutée' : 'Horaires modifiés',
      authorId: command.authorId,
      undo: () => (existing === undefined ? this.shifts.delete(shift.id) : this.shifts.save(existing)),
    });
    await this.notifier?.notify(command.authorId, { kind: 'shiftSaved', date, isUpdate: existing !== undefined });
    return { shift, warnings: alerts };
  }
}
