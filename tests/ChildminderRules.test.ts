import { describe, expect, it } from 'vitest';
import { createShift, type Shift } from '../src/domain/model/Shift';
import { evaluateWeek } from '../src/domain/rules/ChildminderRules';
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

  it('au-delà de 48 h sur une semaine : plafond dépassé', () => {
    expect(evaluateWeek(week('07:30', '17:30')).map((a) => a.kind)).toEqual(['weeklyMaxExceeded']);
  });

  it('repos de moins de 11 h entre deux journées', () => {
    const alerts = evaluateWeek([shift('2027-01-11', '09:00', '21:00'), shift('2027-01-12', '07:00', '12:00')]);
    expect(alerts).toContainEqual({ kind: 'dailyRestTooShort', afterShiftId: '2027-01-11', restMinutes: 600 });
  });

  it("refuse un départ avant l'arrivée", () => {
    expect(() => shift('2027-01-11', '17:00', '08:00')).toThrow();
  });
});
