import type { MemberRepository } from '../../application/ports/MemberRepository';
import type { Member } from '../../domain/model/Member';
import type { NounouDatabase } from './NounouDatabase';

export class DexieMemberRepository implements MemberRepository {
  private readonly db: NounouDatabase;

  public constructor(db: NounouDatabase) {
    this.db = db;
  }

  public findAll(): Promise<Member[]> {
    return this.db.members.toArray();
  }

  public async save(member: Member): Promise<void> {
    await this.db.members.put(member);
  }
}
