import type { Clock } from '../application/ports/Clock';

export class SystemClock implements Clock {
  public nowIso(): string {
    return new Date().toISOString();
  }
}
