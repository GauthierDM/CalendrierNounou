import type { PlanningChange } from '../../domain/model/PlanningNotification';
import type { Clock } from '../ports/Clock';
import type { IdGenerator } from '../ports/IdGenerator';
import type { MemberRepository } from '../ports/MemberRepository';
import type { NotificationRepository } from '../ports/NotificationRepository';

/** Prévient chaque parent, sauf l'auteur, qu'un changement a eu lieu dans le planning. */
export class PlanningNotifier {
  private readonly members: MemberRepository;
  private readonly notifications: NotificationRepository;
  private readonly ids: IdGenerator;
  private readonly clock: Clock;

  public constructor(members: MemberRepository, notifications: NotificationRepository, ids: IdGenerator, clock: Clock) {
    this.members = members;
    this.notifications = notifications;
    this.ids = ids;
    this.clock = clock;
  }

  public async notify(authorId: string, change: PlanningChange): Promise<void> {
    const recipients = (await this.members.findAll()).filter((m) => m.role === 'parent' && m.id !== authorId);
    const createdAt = this.clock.nowIso();
    for (const recipient of recipients) {
      await this.notifications.save({ id: this.ids.next(), recipientId: recipient.id, authorId, change, createdAt, read: false });
    }
  }
}
