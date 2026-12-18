import type { AbsenceRepository } from '../../application/ports/AbsenceRepository';
import type { ChangeLog } from '../../application/ports/ChangeLog';
import type { MemberRepository } from '../../application/ports/MemberRepository';
import type { NotificationRepository } from '../../application/ports/NotificationRepository';
import type { ShiftRepository } from '../../application/ports/ShiftRepository';
import type { Absence } from '../../domain/model/Absence';
import type { Member } from '../../domain/model/Member';
import type { PlanningNotification } from '../../domain/model/PlanningNotification';
import type { Shift } from '../../domain/model/Shift';
import type { IsoDate } from '../../domain/time/IsoDate';

/**
 * Décorateurs : chaque écriture va d'abord dans la base locale (l'appli reste
 * utilisable hors ligne), puis est notée dans la file d'envoi au serveur.
 */
export class RecordingShiftRepository implements ShiftRepository {
  private readonly inner: ShiftRepository;
  private readonly log: ChangeLog;

  public constructor(inner: ShiftRepository, log: ChangeLog) {
    this.inner = inner;
    this.log = log;
  }

  public findBetween(from: IsoDate, to: IsoDate): Promise<Shift[]> {
    return this.inner.findBetween(from, to);
  }

  public async save(shift: Shift): Promise<void> {
    await this.inner.save(shift);
    await this.log.record({ entity: 'shift', op: 'upsert', value: shift });
  }

  public async delete(id: string): Promise<void> {
    await this.inner.delete(id);
    await this.log.record({ entity: 'shift', op: 'delete', id });
  }
}

export class RecordingAbsenceRepository implements AbsenceRepository {
  private readonly inner: AbsenceRepository;
  private readonly log: ChangeLog;

  public constructor(inner: AbsenceRepository, log: ChangeLog) {
    this.inner = inner;
    this.log = log;
  }

  public findOverlapping(from: IsoDate, to: IsoDate): Promise<Absence[]> {
    return this.inner.findOverlapping(from, to);
  }

  public async save(absence: Absence): Promise<void> {
    await this.inner.save(absence);
    await this.log.record({ entity: 'absence', op: 'upsert', value: absence });
  }

  public async delete(id: string): Promise<void> {
    await this.inner.delete(id);
    await this.log.record({ entity: 'absence', op: 'delete', id });
  }
}

export class RecordingMemberRepository implements MemberRepository {
  private readonly inner: MemberRepository;
  private readonly log: ChangeLog;

  public constructor(inner: MemberRepository, log: ChangeLog) {
    this.inner = inner;
    this.log = log;
  }

  public findAll(): Promise<Member[]> {
    return this.inner.findAll();
  }

  public async save(member: Member): Promise<void> {
    await this.inner.save(member);
    await this.log.record({ entity: 'member', op: 'upsert', value: member });
  }
}

export class RecordingNotificationRepository implements NotificationRepository {
  private readonly inner: NotificationRepository;
  private readonly log: ChangeLog;

  public constructor(inner: NotificationRepository, log: ChangeLog) {
    this.inner = inner;
    this.log = log;
  }

  public async save(notification: PlanningNotification): Promise<void> {
    await this.inner.save(notification);
    await this.log.record({ entity: 'notification', op: 'upsert', value: notification });
  }

  public findForRecipient(recipientId: string, limit: number): Promise<PlanningNotification[]> {
    return this.inner.findForRecipient(recipientId, limit);
  }

  public countUnread(recipientId: string): Promise<number> {
    return this.inner.countUnread(recipientId);
  }

  public async markAllRead(recipientId: string): Promise<void> {
    await this.inner.markAllRead(recipientId);
    await this.log.record({ entity: 'notification', op: 'markAllRead', recipientId });
  }
}
