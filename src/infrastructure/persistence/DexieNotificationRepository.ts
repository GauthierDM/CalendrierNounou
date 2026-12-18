import type { NotificationRepository } from '../../application/ports/NotificationRepository';
import type { PlanningNotification } from '../../domain/model/PlanningNotification';
import type { NounouDatabase } from './NounouDatabase';

export class DexieNotificationRepository implements NotificationRepository {
  private readonly db: NounouDatabase;

  public constructor(db: NounouDatabase) {
    this.db = db;
  }

  public async save(notification: PlanningNotification): Promise<void> {
    await this.db.notifications.put(notification);
  }

  public async findForRecipient(recipientId: string, limit: number): Promise<PlanningNotification[]> {
    const all = await this.db.notifications.where('recipientId').equals(recipientId).sortBy('createdAt');
    return all.reverse().slice(0, limit);
  }

  public countUnread(recipientId: string): Promise<number> {
    return this.db.notifications.where('recipientId').equals(recipientId).filter((n) => !n.read).count();
  }

  public async markAllRead(recipientId: string): Promise<void> {
    await this.db.notifications.where('recipientId').equals(recipientId).modify({ read: true });
  }
}
