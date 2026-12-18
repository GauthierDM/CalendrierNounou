import { describe, expect, it } from 'vitest';
import { WorkingCalendar } from '../src/domain/calendar/WorkingCalendar';
import type { Absence } from '../src/domain/model/Absence';
import {
  countWorkableDays,
  exceedsConsecutiveLeave,
  isLeaveDateDeadlineNear,
  leaveYearOf,
  nannyLeaveDaysTaken,
  shortSickDays,
} from '../src/domain/rules/LeaveRules';
import { isoDate } from '../src/domain/time/IsoDate';
import { createAbsence } from '../src/domain/model/Absence';

const calendar = new WorkingCalendar();
const absence = (kind: Absence['kind'], from: string, to: string): Absence => ({
  id: `${kind}-${from}`,
  kind,
  from: isoDate(from),
  to: isoDate(to),
  declaredBy: 'x',
});

describe('règles de congés (CCN IDCC 3239)', () => {
  it('compte les jours ouvrables : lundi → samedi, hors fériés', () => {
    // Semaine du 3 au 9 mai 2027 : jeudi 6 Ascension et samedi 8 mai fériés, dimanche exclu.
    expect(countWorkableDays(isoDate('2027-05-03'), isoDate('2027-05-09'), calendar)).toBe(4);
  });

  it('année de congés du 1er juin au 31 mai', () => {
    expect(leaveYearOf(isoDate('2027-03-10'))).toEqual({ from: '2026-06-01', to: '2027-05-31' });
    expect(leaveYearOf(isoDate('2027-06-01'))).toEqual({ from: '2027-06-01', to: '2028-05-31' });
  });

  it('rappel des dates de congés jusqu’au 1er mars inclus', () => {
    expect(isLeaveDateDeadlineNear(isoDate('2027-02-15'))).toBe(true);
    expect(isLeaveDateDeadlineNear(isoDate('2027-03-01'))).toBe(true);
    expect(isLeaveDateDeadlineNear(isoDate('2027-03-02'))).toBe(false);
  });

  it('avertit au-delà de 24 jours ouvrables d’affilée', () => {
    expect(exceedsConsecutiveLeave(absence('nannyLeave', '2027-07-05', '2027-07-31'), calendar)).toBe(false); // 23 j (14 juillet férié)
    expect(exceedsConsecutiveLeave(absence('nannyLeave', '2027-07-05', '2027-08-07'), calendar)).toBe(true);
  });

  it('additionne les congés de la nounou sur l’année en cours seulement', () => {
    const list = [
      absence('nannyLeave', '2026-05-25', '2026-05-30'), // année précédente
      absence('nannyLeave', '2027-05-31', '2027-06-05'), // à cheval : seul le 31 mai compte
      absence('nannyLeave', '2026-12-21', '2026-12-26'), // 5 j (25 décembre férié)
      absence('childAbsence', '2027-01-04', '2027-01-08'),
    ];
    expect(nannyLeaveDaysTaken(list, isoDate('2027-01-10'), calendar)).toBe(6);
  });

  it('compte les jours d’accueil manqués pour maladie sur 12 mois, hors longue absence', () => {
    const list = [
      absence('childSick', '2026-12-14', '2026-12-15'), // 2 jours
      absence('childSick', '2025-12-08', '2025-12-09'), // plus de 12 mois
      absence('childSick', '2026-11-02', '2026-11-20'), // 19 jours d'affilée : régime long
      absence('childAbsence', '2026-12-16', '2026-12-16'),
    ];
    expect(shortSickDays(list, isoDate('2026-12-18'), calendar)).toBe(2);
  });

  it('seul un parent déclare l’enfant malade', () => {
    const props = absence('childSick', '2027-01-04', '2027-01-04');
    expect(createAbsence(props, 'parent').kind).toBe('childSick');
    expect(() => createAbsence(props, 'nanny')).toThrow();
  });
});
