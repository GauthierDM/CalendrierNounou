import type { Member } from '../../domain/model/Member';

export interface MemberRepository {
  findAll(): Promise<Member[]>;
  save(member: Member): Promise<void>;
}
