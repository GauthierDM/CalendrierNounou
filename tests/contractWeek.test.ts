import { describe, expect, it } from 'vitest';
import { complementaryMinutes, contractMinutesOf, contractReached } from '../src/domain/rules/ContractWeek';
import type { Member } from '../src/domain/model/Member';

const pay = (hours: number) => ({
  hourlyGross: 4.5, contractHoursPerWeek: hours, weeksPerYear: 52, majorationPercent: 10, maintenancePerDay: 3.96, mealPerDay: 0, updatedAt: '2026-12-18T00:00:00Z',
});
const member = (role: Member['role'], hours?: number): Member =>
  ({ id: role, firstName: role, role, color: '#2F6FB0', ...(hours === undefined ? {} : { paySettings: pay(hours) }) }) as Member;

describe('semaine de contrat', () => {
  it('prend les heures du contrat de la nounou en priorité', () => {
    expect(contractMinutesOf([member('parent', 40), member('nanny', 35)])).toBe(35 * 60);
    expect(contractMinutesOf([member('parent', 36), member('nanny')])).toBe(36 * 60);
    expect(contractMinutesOf([member('parent')])).toBeNull();
  });

  it('marque le repos et compte les heures complémentaires jusqu’à 45 h', () => {
    expect(contractReached(35 * 60, 35 * 60)).toBe(true);
    expect(contractReached(30 * 60, 35 * 60)).toBe(false);
    expect(contractReached(35 * 60, null)).toBe(false);
    expect(complementaryMinutes(38 * 60, 35 * 60)).toBe(3 * 60);
    expect(complementaryMinutes(47 * 60, 35 * 60)).toBe(10 * 60);
  });
});
