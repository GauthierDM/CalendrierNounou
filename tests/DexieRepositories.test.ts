import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { isoDate } from '../src/domain/time/IsoDate';
import { parseTimeOfDay } from '../src/domain/time/TimeOfDay';
import { DexieAbsenceRepository } from '../src/infrastructure/persistence/DexieAbsenceRepository';
import { DexieShiftRepository } from '../src/infrastructure/persistence/DexieShiftRepository';
import { NounouDatabase } from '../src/infrastructure/persistence/NounouDatabase';

describe('persistance IndexedDB', () => {
  const db = new NounouDatabase('test-db');
  afterEach(async () => {
    await db.delete();
    await db.open();
  });

  it('stocke et relit les journées par période', async () => {
    const repo = new DexieShiftRepository(db);
    await repo.save({ id: 's1', date: isoDate('2027-01-12'), start: parseTimeOfDay('08:00'), end: parseTimeOfDay('17:00'), authorId: 'p1' });
    await repo.save({ id: 's2', date: isoDate('2027-02-01'), start: parseTimeOfDay('08:00'), end: parseTimeOfDay('17:00'), authorId: 'p1' });
    const january = await repo.findBetween(isoDate('2027-01-01'), isoDate('2027-01-31'));
    expect(january.map((s) => s.id)).toEqual(['s1']);
  });

  it('trouve les absences qui chevauchent une période', async () => {
    const repo = new DexieAbsenceRepository(db);
    await repo.save({ id: 'a1', kind: 'nannyLeave', from: isoDate('2027-01-27'), to: isoDate('2027-02-02'), declaredBy: 'n1' });
    expect(await repo.findOverlapping(isoDate('2027-02-01'), isoDate('2027-02-28'))).toHaveLength(1);
    expect(await repo.findOverlapping(isoDate('2027-03-01'), isoDate('2027-03-31'))).toHaveLength(0);
  });
});
