import { describe, expect, it } from 'vitest';
import { easterSunday, frenchHolidays } from '../src/domain/calendar/frenchHolidays';
import { WorkingCalendar } from '../src/domain/calendar/WorkingCalendar';
import { isoDate } from '../src/domain/time/IsoDate';

describe('jours fériés', () => {
  it.each([
    [2025, '2025-04-20'],
    [2026, '2026-04-05'],
    [2027, '2027-03-28'],
  ])('Pâques %i tombe le %s', (year, expected) => {
    expect(easterSunday(year)).toBe(expected);
  });

  it('liste les 11 jours fériés de 2027', () => {
    const holidays = frenchHolidays(2027);
    expect(holidays).toHaveLength(11);
    expect(holidays.map((h) => h.date)).toContain('2027-05-06'); // Ascension
    expect(holidays.map((h) => h.date)).toContain('2027-05-17'); // Lundi de Pentecôte
  });

  it('classe weekend, férié et jour ouvré', () => {
    const calendar = new WorkingCalendar();
    expect(calendar.kindOf(isoDate('2027-01-01'))).toBe('holiday');
    expect(calendar.kindOf(isoDate('2027-01-02'))).toBe('weekend');
    expect(calendar.kindOf(isoDate('2027-01-04'))).toBe('workday');
  });
});
