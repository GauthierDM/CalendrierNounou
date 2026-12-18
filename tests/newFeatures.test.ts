import { beforeEach, describe, expect, it } from 'vitest';
import { ChangeHistory } from '../src/application/services/ChangeHistory';
import { CopyWeek } from '../src/application/useCases/CopyWeek';
import { DeclareAbsence } from '../src/application/useCases/DeclareAbsence';
import { GetUpcomingDays } from '../src/application/useCases/GetUpcomingDays';
import { GetUsualHours } from '../src/application/useCases/GetUsualHours';
import { PlanShift } from '../src/application/useCases/PlanShift';
import { SetUpHousehold } from '../src/application/useCases/SetUpHousehold';
import { WorkingCalendar } from '../src/domain/calendar/WorkingCalendar';
import { MEMBER_COLORS, type Member } from '../src/domain/model/Member';
import { isoDate } from '../src/domain/time/IsoDate';
import {
  InMemoryAbsenceRepository,
  InMemoryMemberRepository,
  InMemorySessionStore,
  InMemoryShiftRepository,
} from '../src/infrastructure/persistence/InMemoryRepositories';

describe('annuler, horaires habituels, aujourd’hui / demain', () => {
  let shifts: InMemoryShiftRepository;
  let absences: InMemoryAbsenceRepository;
  let members: InMemoryMemberRepository;
  let history: ChangeHistory;
  let plan: PlanShift;
  let claire: Member;
  let sylvie: Member;
  let counter = 0;
  const ids = { next: () => `id-${++counter}` };
  const calendar = new WorkingCalendar();

  beforeEach(async () => {
    shifts = new InMemoryShiftRepository();
    absences = new InMemoryAbsenceRepository();
    members = new InMemoryMemberRepository();
    history = new ChangeHistory();
    [claire, sylvie] = (await new SetUpHousehold(members, new InMemorySessionStore(), ids).execute({
      parentFirstName: 'Claire',
      parentColor: MEMBER_COLORS[0].hex,
      nannyFirstName: 'Sylvie',
    })) as [Member, Member];
    plan = new PlanShift(shifts, absences, calendar, ids, null, history);
  });

  it('annule une modification d’horaires en remettant les anciens', async () => {
    await plan.execute({ date: '2027-01-11', start: '08:00', end: '17:00', authorId: claire.id });
    await plan.execute({ date: '2027-01-11', start: '09:00', end: '16:00', authorId: claire.id });
    expect(history.peek()?.label).toBe('Horaires modifiés');
    await history.undoLast();
    const [shift] = await shifts.findBetween(isoDate('2027-01-11'), isoDate('2027-01-11'));
    expect(shift?.start).toBe(8 * 60);
    expect(history.peek()).toBeNull();
  });

  it('annule un ajout et une copie de semaine', async () => {
    await plan.execute({ date: '2027-01-11', start: '08:00', end: '17:00', authorId: claire.id });
    await new CopyWeek(shifts, absences, calendar, ids, null, history).execute(isoDate('2027-01-11'), claire.id);
    await history.undoLast();
    expect(await shifts.findBetween(isoDate('2027-01-18'), isoDate('2027-01-24'))).toHaveLength(0);
    expect(await shifts.findBetween(isoDate('2027-01-11'), isoDate('2027-01-11'))).toHaveLength(1);
  });

  it('annuler une absence remet les journées qu’elle avait effacées', async () => {
    await plan.execute({ date: '2027-01-12', start: '08:00', end: '17:00', authorId: claire.id });
    await new DeclareAbsence(absences, shifts, members, ids, null, calendar, history).execute({
      kind: 'nannyLeave',
      from: '2027-01-12',
      to: '2027-01-12',
      declaredBy: sylvie.id,
    });
    await history.undoLast();
    expect(await absences.findOverlapping(isoDate('2027-01-12'), isoDate('2027-01-12'))).toHaveLength(0);
    expect(await shifts.findBetween(isoDate('2027-01-12'), isoDate('2027-01-12'))).toHaveLength(1);
  });

  it('propose les horaires du même jour de la semaine précédente', async () => {
    await plan.execute({ date: '2027-01-11', start: '07:30', end: '16:30', authorId: claire.id });
    expect(await new GetUsualHours(shifts).execute(isoDate('2027-01-25'))).toEqual({ start: 7 * 60 + 30, end: 16 * 60 + 30 });
    expect(await new GetUsualHours(shifts).execute(isoDate('2027-01-26'))).toBeNull();
  });

  it('le vendredi, le prochain jour est le lundi', async () => {
    await plan.execute({ date: '2027-01-18', start: '08:00', end: '17:00', authorId: claire.id, note: 'Récupéré à 16 h' });
    const upcoming = await new GetUpcomingDays(shifts, absences, calendar).execute(isoDate('2027-01-15'));
    expect(upcoming.next.date).toBe('2027-01-18');
    expect(upcoming.next.status === 'shift' && upcoming.next.shift.note).toBe('Récupéré à 16 h');
    const weekend = await new GetUpcomingDays(shifts, absences, calendar).execute(isoDate('2027-01-16'));
    expect(weekend.today).toBeNull();
  });
});
