import type { PendingChange } from './PlanningRemote';

export interface LoggedChange {
  readonly seq: number;
  readonly change: PendingChange;
}

/** File d'attente des changements faits hors ligne (outbox). */
export interface ChangeLog {
  record(change: PendingChange): Promise<void>;
  /** Dans l'ordre d'enregistrement. */
  pending(): Promise<LoggedChange[]>;
  acknowledge(seq: number): Promise<void>;
}
