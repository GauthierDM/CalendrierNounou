import { beforeEach, describe, expect, it } from 'vitest';
import { PlanningNotifier } from '../src/application/services/PlanningNotifier';
import { CopyWeek } from '../src/application/useCases/CopyWeek';
import { DeclareAbsence } from '../src/application/useCases/DeclareAbsence';
import { PlanShift } from '../src/application/useCases/PlanShift';
import { SetUpHousehold } from '../src/application/useCases/SetUpHousehold';
import { WorkingCalendar } from '../src/domain/calendar/WorkingCalendar';
import { MEMBER_COLORS, type Member } from '../src/domain/model/Member';
import { isoDate } from '../src/domain/time/IsoDate';
import {
  InMemoryAbsenceRepository,
  InMemoryMemberRepository,
  InMemoryNotificationRepository,
  InMemorySessionStore,
  InMemoryShiftRepository,
} from '../src/infrastructure/persistence/InMemoryRepositories';

describe('plafonds légaux à la saisie et notifications', () => {
  let shifts: InMemoryShiftRepository;
  let absences: InMemoryAbsenceRepository;
  let members: InMemoryMemberRepository;
  let notifications: InMemoryNotificationRepository;
  let plan: PlanShift;
  let notifier: PlanningNotifier;
  let claire: Member;
  let julien: Member;
  let sylvie: Member;
  let counter = 0;
  const ids = { next: () => `id-${++counter}` };
  const calendar = new WorkingCalendar();

  beforeEach(async () => {
    shifts = new InMemoryShiftRepository();
    absences = new InMemoryAbsenceRepository();
    members = new InMemoryMemberRepository();
    notifications = new InMemoryNotificationRepository();
    [claire, julien, sylvie] = (await new SetUpHousehold(members, new InMemorySessionStore(), ids).execute({
      parentFirstName: 'Claire',
      parentColor: MEMBER_COLORS[0].hex,
      secondParentFirstName: 'Julien',
      nannyFirstName: 'Sylvie',
    })) as [Member, Member, Member];
    notifier = new PlanningNotifier(members, notifications, ids, { nowIso: () => '2027-01-10T09:00:00.000Z' });
    plan = new PlanShift(shifts, absences, calendar, ids, notifier);
  });

  it('avertit au-delà de 45 h sans bloquer', async () => {
    for (const d of ['11', '12', '14']) await plan.execute({ date: `2027-01-${d}`, start: '07:00', end: '17:00', authorId: claire.id });
    await plan.execute({ date: '2027-01-13', start: '07:00', end: '13:00', authorId: claire.id });
    const { warnings } = await plan.execute({ date: '2027-01-15', start: '07:00', end: '17:30', authorId: claire.id });
    expect(warnings.map((w) => w.kind)).toEqual(['majoredHours']);
  });

  it('refuse la journée qui ferait dépasser 48 h', async () => {
    for (const d of ['11', '12', '14']) await plan.execute({ date: `2027-01-${d}`, start: '07:00', end: '18:00', authorId: claire.id });
    await plan.execute({ date: '2027-01-13', start: '07:00', end: '13:00', authorId: claire.id });
    await expect(plan.execute({ date: '2027-01-15', start: '07:00', end: '17:00', authorId: claire.id })).rejects.toThrow(/48 h/);
  });

  it('accepte une semaine à 49 h si la moyenne sur 4 mois reste sous 48 h', async () => {
    for (const d of ['04', '05', '07']) await plan.execute({ date: `2027-01-${d}`, start: '08:00', end: '17:00', authorId: claire.id });
    await plan.execute({ date: '2027-01-06', start: '08:00', end: '13:00', authorId: claire.id });
    await plan.execute({ date: '2027-01-08', start: '08:00', end: '17:00', authorId: claire.id });
    for (const d of ['11', '12', '14']) await plan.execute({ date: `2027-01-${d}`, start: '07:00', end: '18:00', authorId: claire.id });
    await plan.execute({ date: '2027-01-13', start: '07:00', end: '13:00', authorId: claire.id });
    const { warnings } = await plan.execute({ date: '2027-01-15', start: '07:00', end: '17:00', authorId: claire.id });
    expect(warnings.map((w) => w.kind)).toEqual(['weekAbove48']);
  });

  it('refuse moins de 11 h de repos entre deux journées', async () => {
    await plan.execute({ date: '2027-01-11', start: '09:00', end: '21:00', authorId: claire.id });
    await expect(plan.execute({ date: '2027-01-12', start: '07:00', end: '12:00', authorId: claire.id })).rejects.toThrow(/11 h/);
  });

  it("prévient l'autre parent et la nounou, pas l'auteur", async () => {
    await plan.execute({ date: '2027-01-11', start: '08:00', end: '17:00', authorId: claire.id });
    expect(await notifications.countUnread(julien.id)).toBe(1);
    expect(await notifications.countUnread(sylvie.id)).toBe(1);
    expect(await notifications.countUnread(claire.id)).toBe(0);

    await plan.execute({ date: '2027-01-11', start: '08:00', end: '16:00', authorId: julien.id });
    const [last] = await notifications.findForRecipient(claire.id, 10);
    expect(last?.change).toEqual({ kind: 'shiftSaved', date: '2027-01-11', isUpdate: true });
  });

  it('prévient les deux parents quand la nounou pose un congé', async () => {
    await new DeclareAbsence(absences, shifts, members, ids, notifier).execute({
      kind: 'nannyLeave', from: '2027-01-27', to: '2027-01-29', declaredBy: sylvie.id,
    });
    expect(await notifications.countUnread(claire.id)).toBe(1);
    expect(await notifications.countUnread(julien.id)).toBe(1);
    expect(await notifications.countUnread(sylvie.id)).toBe(0);
    await notifications.markAllRead(claire.id);
    expect(await notifications.countUnread(claire.id)).toBe(0);
  });

  it('la copie de semaine saute une journée qui ferait dépasser 48 h de moyenne', async () => {
    // Source : 4 × 12 h = 48 h. Cible : déjà 6 h le mercredi ; le 4e jour copié mènerait à 54 h, soit 51 h de moyenne.
    for (const d of ['11', '12', '14', '15']) await plan.execute({ date: `2027-01-${d}`, start: '07:00', end: '19:00', authorId: claire.id });
    await plan.execute({ date: '2027-01-20', start: '07:00', end: '13:00', authorId: claire.id });
    const result = await new CopyWeek(shifts, absences, calendar, ids, notifier).execute(isoDate('2027-01-11'), claire.id);
    expect(result).toEqual({ copied: 3, skipped: 1 });
  });
});
