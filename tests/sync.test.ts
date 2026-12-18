import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import {
  RemoteRejection,
  type HouseholdSnapshot,
  type JoinCode,
  type PendingChange,
  type PlanningRemote,
} from '../src/application/ports/PlanningRemote';
import { HouseholdSync } from '../src/application/services/HouseholdSync';
import { JoinHousehold, normalizeJoinCode } from '../src/application/useCases/JoinHousehold';
import { CreateSharedHousehold } from '../src/application/useCases/SetUpHousehold';
import { DomainError } from '../src/domain/DomainError';
import type { Member } from '../src/domain/model/Member';
import { isoDate } from '../src/domain/time/IsoDate';
import { parseTimeOfDay } from '../src/domain/time/TimeOfDay';
import { DexieShiftRepository } from '../src/infrastructure/persistence/DexieShiftRepository';
import { InMemorySessionStore } from '../src/infrastructure/persistence/InMemoryRepositories';
import { NounouDatabase } from '../src/infrastructure/persistence/NounouDatabase';
import { DexieChangeLog } from '../src/infrastructure/sync/DexieChangeLog';
import { DexieSnapshotStore } from '../src/infrastructure/sync/DexieSnapshotStore';
import { RecordingShiftRepository } from '../src/infrastructure/sync/RecordingRepositories';

const parent: Member = { id: 'p1', firstName: 'Claire', role: 'parent', color: '#2F6FB0' };
const nanny: Member = { id: 'n1', firstName: 'Sylvie', role: 'nanny', color: '#5B4596' };
const shift = { id: 's1', date: isoDate('2027-01-12'), start: parseTimeOfDay('08:00'), end: parseTimeOfDay('17:00'), authorId: 'p1' };

/** Serveur factice : garde ce qu'on lui envoie, peut simuler une coupure réseau. */
class FakeRemote implements PlanningRemote {
  public linked = false;
  public online = true;
  public received: PendingChange[] = [];
  public snapshot: HouseholdSnapshot = { selfId: 'p1', members: [parent, nanny], shifts: [], absences: [], notifications: [] };
  public rejectNext = false;
  public validCodes = new Map<string, string>([['ABC234', 'n1']]);

  public isLinked(): boolean {
    return this.linked;
  }
  public async createHousehold(): Promise<string> {
    this.linked = true;
    return 'hh1';
  }
  public async joinWithCode(code: string): Promise<string> {
    const memberId = this.validCodes.get(code);
    if (memberId === undefined) throw new DomainError('Code inconnu ou déjà utilisé');
    this.validCodes.delete(code);
    this.snapshot = { ...this.snapshot, selfId: memberId };
    this.linked = true;
    return 'hh1';
  }
  public async fetchSnapshot(): Promise<HouseholdSnapshot> {
    if (!this.online) throw new Error('réseau');
    return this.snapshot;
  }
  public async push(change: PendingChange): Promise<void> {
    if (!this.online) throw new Error('réseau');
    if (this.rejectNext) {
      this.rejectNext = false;
      throw new RemoteRejection('refusé');
    }
    this.received.push(change);
  }
  public async joinCodes(): Promise<JoinCode[]> {
    return [];
  }
  public async regenerateJoinCode(): Promise<string> {
    return 'NEW234';
  }
  public async savePushSubscription(): Promise<void> {}
  public onRemoteChange(): () => void {
    return () => undefined;
  }
}

describe('planning partagé', () => {
  const db = new NounouDatabase('sync-test-db');
  afterEach(async () => {
    await db.delete();
    await db.open();
  });

  const setup = () => {
    const remote = new FakeRemote();
    const log = new DexieChangeLog(db);
    const snapshots = new DexieSnapshotStore(db);
    const session = new InMemorySessionStore();
    const sync = new HouseholdSync(remote, log, snapshots, session);
    const shifts = new RecordingShiftRepository(new DexieShiftRepository(db), log);
    return { remote, log, snapshots, session, sync, shifts };
  };

  it('normalise le code saisi', () => {
    expect(normalizeJoinCode(' abc 234 ')).toBe('ABC234');
    expect(normalizeJoinCode('abc-234')).toBe('ABC234');
  });

  it('la nounou rejoint avec son code puis récupère le planning à la synchro', async () => {
    const { remote, session, sync } = setup();
    remote.snapshot = { ...remote.snapshot, shifts: [shift] };
    expect(await new JoinHousehold(remote).execute('abc234')).toBe('hh1');
    await sync.run();
    expect(session.currentMemberId()).toBe('n1');
    expect(await db.shifts.count()).toBe(1);
    expect(await db.members.count()).toBe(2);
  });

  it('refuse un code mal formé sans appeler le serveur', async () => {
    const { remote } = setup();
    await expect(new JoinHousehold(remote).execute('12')).rejects.toThrow('6 caractères');
    expect(remote.linked).toBe(false);
  });

  it('refuse un code déjà utilisé', async () => {
    const { remote } = setup();
    await expect(new JoinHousehold(remote).execute('ZZZ999')).rejects.toThrow('Code inconnu');
  });

  it('le parent crée le foyer en ligne', async () => {
    const { remote } = setup();
    let n = 0;
    const ids = { next: () => `id${++n}` };
    const created = await new CreateSharedHousehold(remote, ids).execute({
      parentFirstName: 'Claire',
      parentColor: '#2F6FB0',
      nannyFirstName: 'Sylvie',
    });
    expect(created.map((m) => m.role)).toEqual(['parent', 'nanny']);
    expect(remote.linked).toBe(true);
  });

  it('garde les changements hors ligne et les envoie au retour du réseau', async () => {
    const { remote, sync, shifts, log } = setup();
    remote.linked = true;
    remote.online = false;
    await shifts.save(shift);
    expect(await sync.run()).toBe('offline');
    expect(await log.pending()).toHaveLength(1);
    expect(await db.shifts.count()).toBe(1); // toujours visible localement

    remote.online = true;
    remote.snapshot = { ...remote.snapshot, shifts: [shift] };
    expect(await sync.run()).toBe('synced');
    expect(remote.received).toEqual([{ entity: 'shift', op: 'upsert', value: shift }]);
    expect(await log.pending()).toHaveLength(0);
  });

  it('abandonne un changement refusé par le serveur et reprend son état', async () => {
    const { remote, sync, shifts, log } = setup();
    remote.linked = true;
    remote.rejectNext = true;
    await shifts.save(shift);
    expect(await sync.run()).toBe('synced');
    expect(await log.pending()).toHaveLength(0);
    expect(await db.shifts.count()).toBe(0); // le serveur fait foi
  });

  it('ne fait rien tant que le téléphone n’est pas rattaché', async () => {
    const { remote, sync, shifts } = setup();
    await shifts.save(shift);
    expect(await sync.run()).toBe('synced');
    expect(remote.received).toHaveLength(0);
  });
});
