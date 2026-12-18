import type { PushChannel, PushPermission, PushSubscriptionData } from '../../application/ports/PushChannel';
import { DomainError } from '../../domain/DomainError';

/** La clé publique VAPID arrive en base64 « url-safe » ; le navigateur la veut en octets. */
function base64UrlToBytes(value: string): Uint8Array<ArrayBuffer> {
  const padded = (value + '='.repeat((4 - (value.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function toBase64Url(buffer: ArrayBuffer | null): string {
  if (buffer === null) return '';
  return btoa(String.fromCharCode(...new Uint8Array(buffer)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

/** Web Push du navigateur (Android, ordinateur, et iPhone une fois l'appli installée). */
export class WebPushChannel implements PushChannel {
  private readonly vapidPublicKey: string;

  public constructor(vapidPublicKey: string) {
    this.vapidPublicKey = vapidPublicKey;
  }

  public permission(): PushPermission {
    const supported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
    return supported ? Notification.permission : 'unsupported';
  }

  public async subscribe(): Promise<PushSubscriptionData> {
    if ((await Notification.requestPermission()) !== 'granted') {
      throw new DomainError('Notifications refusées. Vous pourrez les autoriser plus tard dans les réglages du téléphone.');
    }
    const registration = await navigator.serviceWorker.ready;
    const subscription =
      (await registration.pushManager.getSubscription()) ??
      (await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64UrlToBytes(this.vapidPublicKey) }));
    return {
      endpoint: subscription.endpoint,
      p256dh: toBase64Url(subscription.getKey('p256dh')),
      auth: toBase64Url(subscription.getKey('auth')),
    };
  }
}
