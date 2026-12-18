import { DomainError } from '../../domain/DomainError';
import type { Member } from '../../domain/model/Member';
import { createPaySettings, PAY_FIELD_LABELS, type PayField, type PaySettings } from '../../domain/model/PaySettings';
import { estimatePay, type PayEstimate } from '../../domain/rules/PayEstimate';
import { shiftDurationMinutes } from '../../domain/model/Shift';
import { addDays, fromParts, monthOf, startOfIsoWeek } from '../../domain/time/IsoDate';
import type { WorkingCalendar } from '../../domain/calendar/WorkingCalendar';
import { countCareDays, countWorkableDays } from '../../domain/rules/LeaveRules';
import type { AbsenceRepository } from '../ports/AbsenceRepository';
import type { MemberRepository } from '../ports/MemberRepository';
import type { ShiftRepository } from '../ports/ShiftRepository';

/** Chaque membre (parent ou nounou) enregistre ses propres paramètres. */
export class SavePaySettings {
  private readonly members: MemberRepository;

  public constructor(members: MemberRepository) {
    this.members = members;
  }

  public async execute(memberId: string, settings: Omit<PaySettings, 'updatedAt'>, nowIso: string): Promise<void> {
    const me = (await this.members.findAll()).find((m) => m.id === memberId);
    if (me === undefined) throw new DomainError('Membre introuvable.');
    await this.members.save({ ...me, paySettings: createPaySettings({ ...settings, updatedAt: nowIso }) });
  }
}

export interface MemberEstimate {
  readonly member: Member;
  readonly settings: PaySettings;
  readonly estimate: PayEstimate;
}

export interface PayDifference {
  readonly field: PayField;
  readonly label: string;
  readonly values: readonly { readonly member: Member; readonly value: number }[];
}

export interface MonthPay {
  readonly estimates: readonly MemberEstimate[];
  /** Paramètres qui ne sont pas les mêmes d'un membre à l'autre (vide si tout concorde). */
  readonly differences: readonly PayDifference[];
}

const FIELDS = Object.keys(PAY_FIELD_LABELS) as PayField[];

/** Calcule le salaire du mois avec les paramètres de chaque membre, et signale les écarts. */
export class GetMonthPay {
  private readonly members: MemberRepository;
  private readonly shifts: ShiftRepository;
  private readonly absences: AbsenceRepository;
  private readonly calendar: WorkingCalendar;

  public constructor(members: MemberRepository, shifts: ShiftRepository, absences: AbsenceRepository, calendar: WorkingCalendar) {
    this.members = members;
    this.shifts = shifts;
    this.absences = absences;
    this.calendar = calendar;
  }

  public async execute(year: number, month: number): Promise<MonthPay> {
    const first = fromParts(year, month, 1);
    const last = addDays(fromParts(month === 12 ? year + 1 : year, month === 12 ? 1 : month + 1, 1), -1);
    const gridStart = startOfIsoWeek(first);
    const gridEnd = addDays(startOfIsoWeek(last), 6);
    const [members, shifts, absences] = await Promise.all([
      this.members.findAll(),
      this.shifts.findBetween(gridStart, gridEnd),
      this.absences.findOverlapping(first, last),
    ]);
    // Parties des absences comprises dans le mois.
    const clipped = absences.map((a) => ({ kind: a.kind, from: a.from < first ? first : a.from, to: a.to > last ? last : a.to }));
    const unpaidDays = clipped.filter((a) => a.kind === 'childSick').reduce((n, a) => n + countCareDays(a.from, a.to, this.calendar), 0);
    const paidLeaveDays = clipped.filter((a) => a.kind === 'nannyLeave').reduce((n, a) => n + countWorkableDays(a.from, a.to, this.calendar), 0);
    const careDays = countCareDays(first, last, this.calendar);

    // Une semaine compte pour le mois de son jeudi, comme dans le récap.
    const weekMinutes: number[] = [];
    for (let monday = gridStart; monday <= gridEnd; monday = addDays(monday, 7)) {
      if (monthOf(addDays(monday, 3)) !== month) continue;
      const sunday = addDays(monday, 6);
      weekMinutes.push(shifts.filter((s) => s.date >= monday && s.date <= sunday).reduce((sum, s) => sum + shiftDurationMinutes(s), 0));
    }
    const dayMinutes = shifts.filter((s) => monthOf(s.date) === month).map(shiftDurationMinutes);

    const estimates: MemberEstimate[] = [];
    for (const member of members) {
      if (member.paySettings === undefined) continue;
      estimates.push({ member, settings: member.paySettings, estimate: estimatePay(member.paySettings, { weekMinutes, dayMinutes, careDays, unpaidDays, paidLeaveDays }) });
    }
    const differences = FIELDS.flatMap((field): PayDifference[] => {
      const values = estimates.map((e) => ({ member: e.member, value: e.settings[field] }));
      return new Set(values.map((v) => v.value)).size > 1 ? [{ field, label: PAY_FIELD_LABELS[field], values }] : [];
    });
    return { estimates, differences };
  }
}
