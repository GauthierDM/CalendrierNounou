import { DomainError } from '../../domain/DomainError';
import type { PlanningRemote } from '../ports/PlanningRemote';
import type { PushChannel, PushPermission } from '../ports/PushChannel';

/** Fait sonner ce téléphone quand le planning change, même appli fermée. */
export class EnablePushNotifications {
  private readonly push: PushChannel;
  private readonly remote: PlanningRemote;

  public constructor(push: PushChannel, remote: PlanningRemote) {
    this.push = push;
    this.remote = remote;
  }

  public permission(): PushPermission {
    return this.push.permission();
  }

  public async execute(memberId: string): Promise<void> {
    if (this.push.permission() === 'unsupported') {
      throw new DomainError('Ce téléphone ne permet pas les notifications ici. Sur iPhone, installez d’abord l’appli sur l’écran d’accueil.');
    }
    if (this.push.permission() === 'denied') {
      throw new DomainError('Les notifications sont bloquées : autorisez-les dans les réglages du téléphone pour cette appli.');
    }
    const subscription = await this.push.subscribe();
    await this.remote.savePushSubscription(memberId, subscription);
  }
}
