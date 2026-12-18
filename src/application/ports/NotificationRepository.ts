import type { PlanningNotification } from '../../domain/model/PlanningNotification';

export interface NotificationRepository {
  save(notification: PlanningNotification): Promise<void>;
  /** Les plus récentes d'abord. */
  findForRecipient(recipientId: string, limit: number): Promise<PlanningNotification[]>;
  countUnread(recipientId: string): Promise<number>;
  markAllRead(recipientId: string): Promise<void>;
}
