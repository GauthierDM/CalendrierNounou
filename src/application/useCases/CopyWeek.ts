import type { WorkingCalendar } from '../../domain/calendar/WorkingCalendar';
import { latestEndOn } from '../../domain/rules/AvailabilityRules';
import { addDays, isoWeekday, startOfIsoWeek, type IsoDate } from '../../domain/time/IsoDate';
import type { AbsenceRepository } from '../ports/AbsenceRepository';
import type { IdGenerator } from '../ports/IdGenerator';
import type { ShiftRepository } from '../ports/ShiftRepository';
import type { ChangeHistory } from '../services/ChangeHistory';
import type { PlanningNotifier } from '../services/PlanningNotifier';
import { weekAround, evaluateWithCandidate, isBlocking } from '../../domain/rules/ChildminderRules';
import type { Shift } from '../../domain/model/Shift';

export interface CopyWeekResult {
  readonly copied: number;
  /** Jours non copiés : férié, absence, journée déjà saisie ou plafond légal dépassé. */
  readonly skipped: number;
}

/** Recopie les horaires d'une semaine sur la suivante, sans écraser ce qui existe déjà. */
export class CopyWeek {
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

  public async execute(sourceDay: IsoDate, authorId: string): Promise<CopyWeekResult> {
    const sourceMonday = startOfIsoWeek(sourceDay);
    const targetMonday = addDays(sourceMonday, 7);
    const targetSunday = addDays(targetMonday, 6);
    const window = weekAround(targetMonday);
    const [source, nearby, absences] = await Promise.all([
      this.shifts.findBetween(sourceMonday, addDays(sourceMonday, 6)),
      this.shifts.findBetween(window.from, window.to),
      this.absences.findOverlapping(targetMonday, targetSunday),
    ]);
    const taken = new Set(nearby.filter((s) => s.date >= targetMonday && s.date <= targetSunday).map((s) => s.date));
    const context: Shift[] = [...nearby];

    const copiedIds: string[] = [];
    let copied = 0;
    let skipped = 0;
    for (const shift of source) {
      const date = addDays(targetMonday, isoWeekday(shift.date) - 1);
      const blocked =
        !this.calendar.isWorkingDay(date) ||
        taken.has(date) ||
        shift.end > (latestEndOn(date) ?? Number.POSITIVE_INFINITY) || absences.some((a) => a.from <= date && date <= a.to);
      if (blocked) {
        skipped += 1;
        continue;
      }
      const { note: _note, ...withoutNote } = shift;
      const copy: Shift = { ...withoutNote, id: this.ids.next(), date, authorId };
      if (evaluateWithCandidate(copy, context).some(isBlocking)) {
        skipped += 1;
        continue;
      }
      await this.shifts.save(copy);
      context.push(copy);
      copiedIds.push(copy.id);
      copied += 1;
    }
    if (copied > 0) {
      this.history?.record({
        label: 'Semaine copiée',
        authorId,
        undo: async () => {
          for (const id of copiedIds) await this.shifts.delete(id);
        },
      });
    }
    if (copied > 0) await this.notifier?.notify(authorId, { kind: 'weekCopied', fromMonday: sourceMonday, count: copied });
    return { copied, skipped };
  }
}
