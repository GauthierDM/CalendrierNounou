import { describe, expect, it } from 'vitest';
import { GetMonthPay, SavePaySettings } from '../src/application/useCases/PayEstimates';
import { createPaySettings, type PaySettings } from '../src/domain/model/PaySettings';
import { createShift } from '../src/domain/model/Shift';
import { estimatePay } from '../src/domain/rules/PayEstimate';
import { isoDate } from '../src/domain/time/IsoDate';
import { parseTimeOfDay } from '../src/domain/time/TimeOfDay';
import { WorkingCalendar } from '../src/domain/calendar/WorkingCalendar';
import { InMemoryAbsenceRepository, InMemoryMemberRepository, InMemoryShiftRepository } from '../src/infrastructure/persistence/InMemoryRepositories';

const settings: PaySettings = {
  hourlyGross: 4.5,
  contractHoursPerWeek: 40,
  weeksPerYear: 52,
  majorationPercent: 10,
  maintenancePerDay: 3.96,
  mealPerDay: 0,
  updatedAt: '2026-12-18T00:00:00Z',
};

describe('salaire estimé', () => {
  it('mensualise, compte les heures complémentaires et majorées', () => {
    // 40 h × 52 / 12 × 4,50 = 780 € ; une semaine à 47 h : 5 h complémentaires + 2 h majorées.
    const e = estimatePay(settings, { weekMinutes: [47 * 60], dayMinutes: [9 * 60], careDays: 20, unpaidDays: 0, paidLeaveDays: 0 });
    expect(e.baseSalary).toBe(780);
    expect(e.complementaryPay).toBe(22.5);
    expect(e.majoredPay).toBe(9.9);
    expect(e.maintenance).toBe(3.96);
    // Net : brut × 0,78, entretien ajouté sans cotisations.
    expect(e.netSalary).toBe(Math.round((780 + 22.5 + 9.9) * 0.7812 * 100) / 100);
    expect(e.netTotal).toBe(Math.round((e.netSalary + 3.96) * 100) / 100);
  });

  it('contrat de 47 h : n’ajoute que la majoration sur les heures contractuelles au-delà de 45 h', () => {
    // Semaine à 48 h : 2 h contractuelles (majoration seule : 2 × 4,50 × 10 % = 0,90 €)
    // + 1 h hors contrat payée en entier au taux majoré (4,95 €).
    const e = estimatePay({ ...settings, contractHoursPerWeek: 47 }, { weekMinutes: [48 * 60], dayMinutes: [], careDays: 20, unpaidDays: 0, paidLeaveDays: 0 });
    expect(e.complementaryPay).toBe(0);
    expect(e.majoredHours).toBe(3);
    expect(e.majoredPay).toBe(5.85);
  });

  it('proratise l’entretien sans descendre sous 2,65 €', () => {
    const e = estimatePay(settings, { weekMinutes: [], dayMinutes: [3 * 60, 18 * 60], careDays: 20, unpaidDays: 0, paidLeaveDays: 0 });
    expect(e.maintenance).toBe(2.65 + 7.92);
  });

  it('retire les jours malade et calcule les deux totaux', () => {
    // 2 jours malades sur 20 : retenue de 10 % du mensualisé (78 €).
    const e = estimatePay(settings, { weekMinutes: [], dayMinutes: [], careDays: 20, unpaidDays: 2, paidLeaveDays: 0 });
    expect(e.absenceDeduction).toBe(78);
    expect(e.grossSalary).toBe(702);
    expect(e.totalWithPaidLeave).toBe(e.total);
    // 46 semaines : 690 € de mensualisé, 5 jours de congés pris = 690 / 26 × 5 = 132,69 € en plus.
    const short = estimatePay({ ...settings, weeksPerYear: 46 }, { weekMinutes: [], dayMinutes: [], careDays: 20, unpaidDays: 0, paidLeaveDays: 5 });
    expect(short.paidLeave).toBe(132.69);
    expect(short.totalWithPaidLeave).toBe(822.69);
  });

  it('refuse un taux sous le minimum conventionnel', () => {
    expect(() => createPaySettings({ ...settings, hourlyGross: 4 })).toThrow(/4,20/);
    expect(() => createPaySettings({ ...settings, majorationPercent: 5 })).toThrow(/10 %/);
  });

  it('signale qui a saisi quoi quand les calculs diffèrent', async () => {
    const members = new InMemoryMemberRepository();
    await members.save({ id: 'claire', firstName: 'Claire', role: 'parent', color: '#2F6FB0' });
    await members.save({ id: 'sylvie', firstName: 'Sylvie', role: 'nanny', color: '#5B4596' });
    const shifts = new InMemoryShiftRepository();
    await shifts.save(createShift({ id: 's1', date: isoDate('2027-01-11'), start: parseTimeOfDay('08:00'), end: parseTimeOfDay('17:00'), authorId: 'claire' }));
    const save = new SavePaySettings(members);
    const { updatedAt: _u, ...values } = settings;
    await save.execute('claire', values, 'now');
    await save.execute('sylvie', { ...values, hourlyGross: 4.6 }, 'now');

    const pay = await new GetMonthPay(members, shifts, new InMemoryAbsenceRepository(), new WorkingCalendar()).execute(2027, 1);
    expect(pay.estimates).toHaveLength(2);
    expect(pay.differences).toHaveLength(1);
    expect(pay.differences[0]?.values.map((v) => [v.member.firstName, v.value])).toEqual([
      ['Claire', 4.5],
      ['Sylvie', 4.6],
    ]);
  });
});
