import { describe, expect, it } from 'vitest';
import { createShift, type Shift } from '../src/domain/model/Shift';
import { evaluateFourMonthAverage, evaluateWeek } from '../src/domain/rules/ChildminderRules';
import { isoDate } from '../src/domain/time/IsoDate';
import { parseTimeOfDay } from '../src/domain/time/TimeOfDay';

const shift = (date: string, start: string, end: string): Shift =>
  createShift({ id: date, date: isoDate(date), start: parseTimeOfDay(start), end: parseTimeOfDay(end), authorId: 'p1' });

const week = (start: string, end: string): Shift[] =>
  ['2027-01-11', '2027-01-12', '2027-01-13', '2027-01-14', '2027-01-15'].map((d) => shift(d, start, end));

describe("règles assistante maternelle", () => {
  it("45 h pile : aucune alerte", () => {
    expect(evaluateWeek(week('08:00', '17:00'))).toEqual([]);
  });

  it("entre 45 h et 48 h : heures majorées", () => {
    expect(evaluateWeek(week('08:00', '17:30')).map((a) => a.kind)).toEqual(['majoredHours']);
  });

  it('au-delà de 48 h sur une semaine : simple avertissement', () => {
    expect(evaluateWeek(week('07:30', '17:30')).map((a) => a.kind)).toEqual(['weekAbove48']);
  });

  it('moyenne sur 4 mois : 50 h puis 44 h passent (47 h), 50 h seule ne passe pas', () => {
    const fifty = week('07:30', '17:30');
    expect(evaluateFourMonthAverage(isoDate('2027-01-11'), fifty)?.kind).toBe('averageMaxExceeded');
    const previous = ['2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07'].map((d) => shift(d, '07:00', '18:00'));
    expect(evaluateFourMonthAverage(isoDate('2027-01-11'), [...previous, ...fifty])).toBeNull();
  });

  it('seules les semaines travaillées entrent dans la moyenne', () => {
    const fifty = week('07:30', '17:30');
    const longAgo = ['2026-08-03'].map((d) => shift(d, '08:00', '10:00'));
    // Hors de la fenêtre de 17 semaines : ne dilue pas la moyenne.
    expect(evaluateFourMonthAverage(isoDate('2027-01-11'), [...fifty, ...longAgo])).not.toBeNull();
    expect(evaluateFourMonthAverage(isoDate('2027-01-11'), fifty)).not.toBeNull();
  });

  it('repos de moins de 11 h entre deux journées', () => {
    const alerts = evaluateWeek([shift('2027-01-11', '09:00', '21:00'), shift('2027-01-12', '07:00', '12:00')]);
    expect(alerts).toContainEqual({ kind: 'dailyRestTooShort', afterShiftId: '2027-01-11', restMinutes: 600 });
  });

  it("refuse un départ avant l'arrivée", () => {
    expect(() => shift('2027-01-11', '17:00', '08:00')).toThrow();
  });
});
