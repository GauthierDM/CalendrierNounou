import { beforeEach, describe, expect, it } from 'vitest';
import { GetMonthPlanning } from '../src/application/useCases/GetMonthPlanning';
import { GetWeekSummary } from '../src/application/useCases/GetWeekSummary';
import { PlanShift } from '../src/application/useCases/PlanShift';
import { WorkingCalendar } from '../src/domain/calendar/WorkingCalendar';
import { isoDate } from '../src/domain/time/IsoDate';
import { InMemoryAbsenceRepository, InMemoryShiftRepository } from '../src/infrastructure/persistence/InMemoryRepositories';

describe('cas d’usage', () => {
  let shifts: InMemoryShiftRepository;
  let absences: InMemoryAbsenceRepository;
  let planShift: PlanShift;
  const calendar = new WorkingCalendar();
  let counter = 0;

  beforeEach(() => {
    shifts = new InMemoryShiftRepository();
    absences = new InMemoryAbsenceRepository();
    planShift = new PlanShift(shifts, absences, calendar, { next: () => `id-${++counter}` });
  });

  it('refuse un jour férié et un week-end', async () => {
    await expect(planShift.execute({ date: '2027-01-01', start: '08:00', end: '17:00', authorId: 'p1' })).rejects.toThrow(/férié/);
    await expect(planShift.execute({ date: '2027-01-02', start: '08:00', end: '17:00', authorId: 'p1' })).rejects.toThrow(/week-end/);
  });

  it('refuse un jour de congé de la nounou', async () => {
    await absences.save({ id: 'a1', kind: 'nannyLeave', from: isoDate('2027-01-27'), to: isoDate('2027-01-29'), declaredBy: 'n1' });
    await expect(planShift.execute({ date: '2027-01-28', start: '08:00', end: '17:00', authorId: 'p1' })).rejects.toThrow(/absence/);
  });

  it('remplace la journée existante au lieu d’en créer une seconde', async () => {
    await planShift.execute({ date: '2027-01-12', start: '08:00', end: '17:00', authorId: 'p1' });
    await planShift.execute({ date: '2027-01-12', start: '08:00', end: '17:30', authorId: 'p2' });
    const stored = await shifts.findBetween(isoDate('2027-01-12'), isoDate('2027-01-12'));
    expect(stored).toHaveLength(1);
    expect(stored[0]?.authorId).toBe('p2');
  });

  it('construit le mois de janvier 2027 et totalise les heures', async () => {
    await planShift.execute({ date: '2027-01-04', start: '08:00', end: '17:00', authorId: 'p1' });
    await planShift.execute({ date: '2027-01-05', start: '08:00', end: '17:30', authorId: 'p1' });
    const month = await new GetMonthPlanning(shifts, absences, calendar).execute(2027, 1);
    expect(month.days).toHaveLength(35);
    expect(month.days[0]?.date).toBe('2026-12-28');
    expect(month.days.find((d) => d.date === '2027-01-01')?.status).toBe('holiday');
    expect(month.totalMinutes).toBe(9 * 60 + 9.5 * 60);
    expect(month.workedDays).toBe(2);
  });

  it('résume la semaine avec ses alertes', async () => {
    for (const d of ['11', '12', '14', '15']) {
      await planShift.execute({ date: `2027-01-${d}`, start: '08:00', end: '18:00', authorId: 'p1' });
    }
    await planShift.execute({ date: '2027-01-13', start: '07:00', end: '13:00', authorId: 'p1' });
    const summary = await new GetWeekSummary(shifts, absences, calendar).execute(isoDate('2027-01-13'));
    expect(summary.monday).toBe('2027-01-11');
    expect(summary.days).toHaveLength(7);
    expect(summary.totalMinutes).toBe(46 * 60);
    expect(summary.alerts.map((a) => a.kind)).toEqual(['needsWrittenAgreement']);
  });

  it('refuse une fin après 13 h le mercredi', async () => {
    await expect(planShift.execute({ date: '2027-01-13', start: '08:00', end: '13:30', authorId: 'p1' })).rejects.toThrow(/mercredi/);
    await expect(planShift.execute({ date: '2027-01-13', start: '08:00', end: '13:00', authorId: 'p1' })).resolves.toBeDefined();
  });
});
