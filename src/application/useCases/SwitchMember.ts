import { DomainError } from '../../domain/DomainError';
import type { MemberRepository } from '../ports/MemberRepository';
import type { SessionStore } from '../ports/SessionStore';

/** Change l'utilisateur de cet appareil (en attendant les comptes synchronisés). */
export class SwitchMember {
  private readonly members: MemberRepository;
  private readonly session: SessionStore;

  public constructor(members: MemberRepository, session: SessionStore) {
    this.members = members;
    this.session = session;
  }

  public async execute(memberId: string): Promise<void> {
    if (!(await this.members.findAll()).some((m) => m.id === memberId)) {
      throw new DomainError('Membre introuvable.');
    }
    this.session.setCurrentMemberId(memberId);
  }
}
