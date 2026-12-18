import { DomainError } from '../../domain/DomainError';
import { createMember } from '../../domain/model/Member';
import type { MemberRepository } from '../ports/MemberRepository';

/** Un parent choisit sa couleur (le second parent la choisit depuis son téléphone). */
export class ChangeMyColor {
  private readonly members: MemberRepository;

  public constructor(members: MemberRepository) {
    this.members = members;
  }

  public async execute(memberId: string, color: string): Promise<void> {
    const all = await this.members.findAll();
    const me = all.find((m) => m.id === memberId);
    if (me === undefined) throw new DomainError('Membre introuvable.');
    if (me.role !== 'parent') throw new DomainError('Seuls les parents choisissent une couleur.');
    if (all.some((m) => m.id !== memberId && m.color === color)) throw new DomainError('Cette couleur est déjà prise.');
    await this.members.save(createMember({ ...me, color }));
  }
}
