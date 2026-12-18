import { DomainError } from '../../domain/DomainError';
import { createMember, firstFreeColor, NANNY_COLOR, type Member } from '../../domain/model/Member';
import type { IdGenerator } from '../ports/IdGenerator';
import type { MemberRepository } from '../ports/MemberRepository';
import type { PlanningRemote } from '../ports/PlanningRemote';
import type { SessionStore } from '../ports/SessionStore';

export interface SetUpHouseholdCommand {
  readonly parentFirstName: string;
  readonly parentColor: string;
  readonly secondParentFirstName?: string;
  readonly nannyFirstName?: string;
}

export interface HouseholdCreator {
  execute(command: SetUpHouseholdCommand): Promise<Member[]>;
}

/** Le parent qui crée le planning en premier, puis les autres membres prévus. */
function buildMembers(command: SetUpHouseholdCommand, ids: IdGenerator): Member[] {
  const parent = createMember({ id: ids.next(), firstName: command.parentFirstName, role: 'parent', color: command.parentColor });
  const created: Member[] = [parent];
  if (command.secondParentFirstName?.trim()) {
    created.push(
      createMember({ id: ids.next(), firstName: command.secondParentFirstName, role: 'parent', color: firstFreeColor([parent.color]) }),
    );
  }
  if (command.nannyFirstName?.trim()) {
    created.push(createMember({ id: ids.next(), firstName: command.nannyFirstName, role: 'nanny', color: NANNY_COLOR }));
  }
  return created;
}

/** Premier lancement, mode local : le foyer n'existe que sur ce téléphone. */
export class SetUpHousehold implements HouseholdCreator {
  private readonly members: MemberRepository;
  private readonly session: SessionStore;
  private readonly ids: IdGenerator;

  public constructor(members: MemberRepository, session: SessionStore, ids: IdGenerator) {
    this.members = members;
    this.session = session;
    this.ids = ids;
  }

  public async execute(command: SetUpHouseholdCommand): Promise<Member[]> {
    if ((await this.members.findAll()).length > 0) {
      throw new DomainError('Le planning est déjà configuré sur cet appareil.');
    }
    const created = buildMembers(command, this.ids);
    for (const member of created) await this.members.save(member);
    this.session.setCurrentMemberId(created[0]?.id ?? '');
    return created;
  }
}

/** Premier lancement, mode partagé : le foyer est créé sur le serveur ; ses données arrivent à la synchro. */
export class CreateSharedHousehold implements HouseholdCreator {
  private readonly remote: PlanningRemote;
  private readonly ids: IdGenerator;

  public constructor(remote: PlanningRemote, ids: IdGenerator) {
    this.remote = remote;
    this.ids = ids;
  }

  public async execute(command: SetUpHouseholdCommand): Promise<Member[]> {
    const created = buildMembers(command, this.ids);
    const self = created[0];
    if (self === undefined) throw new DomainError('Le prénom est obligatoire.');
    await this.remote.createHousehold(created, self.id);
    return created;
  }
}
