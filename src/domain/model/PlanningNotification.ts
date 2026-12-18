import type { IsoDate } from '../time/IsoDate';

/** Ce qui a changé dans le planning, pour prévenir les autres parents. */
export type PlanningChange =
  | { readonly kind: 'shiftSaved'; readonly date: IsoDate; readonly isUpdate: boolean }
  | { readonly kind: 'weekCopied'; readonly fromMonday: IsoDate; readonly count: number }
  | { readonly kind: 'absenceDeclared'; readonly from: IsoDate; readonly to: IsoDate }
  | { readonly kind: 'absenceCancelled'; readonly from: IsoDate; readonly to: IsoDate };

export interface PlanningNotification {
  readonly id: string;
  readonly recipientId: string;
  readonly authorId: string;
  readonly change: PlanningChange;
  /** Horodatage ISO 8601. */
  readonly createdAt: string;
  readonly read: boolean;
}
