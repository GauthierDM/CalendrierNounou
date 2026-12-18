import type { Member } from '../../domain/model/Member';
import type { MemberRepository } from '../ports/MemberRepository';
import type { PlanningRemote } from '../ports/PlanningRemote';
import type { SessionStore } from '../ports/SessionStore';

export interface Household {
  readonly members: readonly Member[];
  readonly currentMember: Member | null;
}

export class GetHousehold {
  private readonly members: MemberRepository;
  private readonly session: SessionStore;
  private readonly remote: PlanningRemote | null;

  public constructor(members: MemberRepository, session: SessionStore, remote: PlanningRemote | null = null) {
    this.members = members;
    this.session = session;
    this.remote = remote;
  }

  public async execute(): Promise<Household> {
    const members = await this.members.findAll();
    // En mode partagé, un téléphone non rattaché doit d'abord créer ou rejoindre un planning.
    if (this.remote !== null && !this.remote.isLinked()) return { members, currentMember: null };
    const currentId = this.session.currentMemberId();
    return { members, currentMember: members.find((m) => m.id === currentId) ?? null };
  }
}
