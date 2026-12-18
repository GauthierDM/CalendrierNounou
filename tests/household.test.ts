import { beforeEach, describe, expect, it } from 'vitest';
import { CancelAbsence } from '../src/application/useCases/CancelAbsence';
import { CopyWeek } from '../src/application/useCases/CopyWeek';
import { DeclareAbsence } from '../src/application/useCases/DeclareAbsence';
import { GetHousehold } from '../src/application/useCases/GetHousehold';
import { PlanShift } from '../src/application/useCases/PlanShift';
import { SetUpHousehold } from '../src/application/useCases/SetUpHousehold';
import { SwitchMember } from '../src/application/useCases/SwitchMember';
import { WorkingCalendar } from '../src/domain/calendar/WorkingCalendar';
import { MEMBER_COLORS, type Member } from '../src/domain/model/Member';
import { isoDate } from '../src/domain/time/IsoDate';
import {
  InMemoryAbsenceRepository,
  InMemoryMemberRepository,
  InMemorySessionStore,
  InMemoryShiftRepository,
} from '../src/infrastructure/persistence/InMemoryRepositories';

describe('foyer, absences et copie de semaine', () => {
  let members: InMemoryMemberRepository;
  let session: InMemorySessionStore;
  let shifts: InMemoryShiftRepository;
  let absences: InMemoryAbsenceRepository;
  let counter: number;
  const ids = { next: () => `id-${++counter}` };
  const calendar = new WorkingCalendar();
  let parent: Member;
  let nanny: Member;

  beforeEach(async () => {
    counter = 0;
    members = new InMemoryMemberRepository();
    session = new InMemorySessionStore();
    shifts = new InMemoryShiftRepository();
    absences = new InMemoryAbsenceRepository();
    const created = await new SetUpHousehold(members, session, ids).execute({
      parentFirstName: '  Claire ',
      parentColor: MEMBER_COLORS[0].hex,
      secondParentFirstName: 'Julien',
      nannyFirstName: 'Sylvie',
    });
    [parent] = created as [Member];
    nanny = created.find((m) => m.role === 'nanny') as Member;
  });

  it('crée le foyer, nettoie les prénoms et donne une autre couleur au second parent', async () => {
    const household = await new GetHousehold(members, session).execute();
    expect(household.members.map((m) => m.firstName)).toEqual(['Claire', 'Julien', 'Sylvie']);
    expect(household.currentMember?.firstName).toBe('Claire');
    expect(household.members[1]?.color).not.toBe(MEMBER_COLORS[0].hex);
  });

  it('refuse une seconde configuration', async () => {
    await expect(new SetUpHousehold(members, session, ids).execute({ parentFirstName: 'X', parentColor: MEMBER_COLORS[0].hex })).rejects.toThrow();
  });

  it('change de membre sur cet appareil', async () => {
    await new SwitchMember(members, session).execute(nanny.id);
    expect((await new GetHousehold(members, session).execute()).currentMember?.role).toBe('nanny');
  });

  it('seule la nounou déclare ses congés, et les journées couvertes sont retirées', async () => {
    const declare = new DeclareAbsence(absences, shifts, members, ids);
    await new PlanShift(shifts, absences, calendar, ids).execute({ date: '2027-01-28', start: '08:00', end: '17:00', authorId: parent.id });

    await expect(declare.execute({ kind: 'nannyLeave', from: '2027-01-27', to: '2027-01-29', declaredBy: parent.id })).rejects.toThrow(/nounou/);
    const result = await declare.execute({ kind: 'nannyLeave', from: '2027-01-27', to: '2027-01-29', declaredBy: nanny.id });
    expect(result.removedShifts).toBe(1);
    await expect(declare.execute({ kind: 'childAbsence', from: '2027-01-29', to: '2027-01-29', declaredBy: parent.id })).rejects.toThrow(/déjà/);
  });

  it("les parents annulent les absences de l'enfant, pas la nounou", async () => {
    const { absence } = await new DeclareAbsence(absences, shifts, members, ids).execute({
      kind: 'childAbsence', from: '2027-02-08', to: '2027-02-08', declaredBy: parent.id,
    });
    const cancel = new CancelAbsence(absences);
    const period = { from: isoDate('2027-01-01'), to: isoDate('2027-12-31') };
    await expect(cancel.execute(absence.id, period, nanny)).rejects.toThrow();
    await cancel.execute(absence.id, period, parent);
    expect(await absences.findOverlapping(period.from, period.to)).toHaveLength(0);
  });

  it('copie la semaine en sautant fériés, absences et jours déjà saisis', async () => {
    const plan = new PlanShift(shifts, absences, calendar, ids);
    // On copie la semaine du 10 mai 2027 vers celle du 17 mai, qui commence par le lundi de Pentecôte.
    for (const d of ['10', '11', '12', '13', '14']) {
      if (d === '13') continue; // jeudi laissé vide
      await plan.execute({ date: `2027-05-${d}`, start: '08:00', end: d === '12' ? '12:30' : '17:00', authorId: parent.id });
    }
    await plan.execute({ date: '2027-05-18', start: '09:00', end: '16:00', authorId: parent.id });

    const result = await new CopyWeek(shifts, absences, calendar, ids).execute(isoDate('2027-05-12'), parent.id);
    // 4 journées source : lundi → Pentecôte (17) ignoré, mardi 18 déjà saisi, mercredi et vendredi copiés.
    expect(result).toEqual({ copied: 2, skipped: 2 });
    const target = await shifts.findBetween(isoDate('2027-05-17'), isoDate('2027-05-23'));
    expect(target.map((s) => s.date)).toEqual(['2027-05-18', '2027-05-19', '2027-05-21']);
  });
});
