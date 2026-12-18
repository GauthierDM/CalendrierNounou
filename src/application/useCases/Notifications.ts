import type { PlanningNotification } from '../../domain/model/PlanningNotification';
import type { NotificationRepository } from '../ports/NotificationRepository';

const PAGE_SIZE = 50;

export class ListNotifications {
  private readonly notifications: NotificationRepository;

  public constructor(notifications: NotificationRepository) {
    this.notifications = notifications;
  }

  public execute(recipientId: string): Promise<PlanningNotification[]> {
    return this.notifications.findForRecipient(recipientId, PAGE_SIZE);
  }
}

export class CountUnreadNotifications {
  private readonly notifications: NotificationRepository;

  public constructor(notifications: NotificationRepository) {
    this.notifications = notifications;
  }

  public execute(recipientId: string): Promise<number> {
    return this.notifications.countUnread(recipientId);
  }
}

export class MarkNotificationsRead {
  private readonly notifications: NotificationRepository;

  public constructor(notifications: NotificationRepository) {
    this.notifications = notifications;
  }

  public execute(recipientId: string): Promise<void> {
    return this.notifications.markAllRead(recipientId);
  }
}
