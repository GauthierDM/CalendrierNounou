import type { MemberRepository } from '../../application/ports/MemberRepository';
import type { SessionStore } from '../../application/ports/SessionStore';
import type { Member } from '../../domain/model/Member';
import type { NotificationRepository } from '../../application/ports/NotificationRepository';
import type { PlanningNotification } from '../../domain/model/PlanningNotification';
import type { AbsenceRepository } from '../../application/ports/AbsenceRepository';
import type { ShiftRepository } from '../../application/ports/ShiftRepository';
import type { Absence } from '../../domain/model/Absence';
import type { Shift } from '../../domain/model/Shift';
import type { IsoDate } from '../../domain/time/IsoDate';

/** Adaptateurs en mémoire, utilisés par les tests. */
export class InMemoryShiftRepository implements ShiftRepository {
  private readonly items = new Map<string, Shift>();

  public async findBetween(from: IsoDate, to: IsoDate): Promise<Shift[]> {
    return [...this.items.values()].filter((s) => s.date >= from && s.date <= to).sort((a, b) => (a.date < b.date ? -1 : 1));
  }

  public async save(shift: Shift): Promise<void> {
    this.items.set(shift.id, shift);
  }

  public async delete(id: string): Promise<void> {
    this.items.delete(id);
  }
}

export class InMemoryAbsenceRepository implements AbsenceRepository {
  private readonly items = new Map<string, Absence>();

  public async findOverlapping(from: IsoDate, to: IsoDate): Promise<Absence[]> {
    return [...this.items.values()].filter((a) => a.from <= to && a.to >= from);
  }

  public async save(absence: Absence): Promise<void> {
    this.items.set(absence.id, absence);
  }

  public async delete(id: string): Promise<void> {
    this.items.delete(id);
  }
}

export class InMemoryMemberRepository implements MemberRepository {
  private readonly items = new Map<string, Member>();

  public async findAll(): Promise<Member[]> {
    return [...this.items.values()];
  }

  public async save(member: Member): Promise<void> {
    this.items.set(member.id, member);
  }
}

export class InMemorySessionStore implements SessionStore {
  private current: string | null = null;

  public currentMemberId(): string | null {
    return this.current;
  }

  public setCurrentMemberId(id: string): void {
    this.current = id;
  }
}

export class InMemoryNotificationRepository implements NotificationRepository {
  private readonly items: PlanningNotification[] = [];

  public async save(notification: PlanningNotification): Promise<void> {
    this.items.push(notification);
  }

  public async findForRecipient(recipientId: string, limit: number): Promise<PlanningNotification[]> {
    return this.items.filter((n) => n.recipientId === recipientId).reverse().slice(0, limit);
  }

  public async countUnread(recipientId: string): Promise<number> {
    return this.items.filter((n) => n.recipientId === recipientId && !n.read).length;
  }

  public async markAllRead(recipientId: string): Promise<void> {
    this.items.forEach((n, i) => {
      if (n.recipientId === recipientId) this.items[i] = { ...n, read: true };
    });
  }
}
