import type { JoinCode, PlanningRemote } from '../ports/PlanningRemote';

/** Codes d'invitation encore inutilisés (visibles par les parents seulement). */
export class ListJoinCodes {
  private readonly remote: PlanningRemote;

  public constructor(remote: PlanningRemote) {
    this.remote = remote;
  }

  public execute(): Promise<JoinCode[]> {
    return this.remote.joinCodes();
  }
}

/** Nouveau code pour un membre : téléphone perdu, appli réinstallée… */
export class RegenerateJoinCode {
  private readonly remote: PlanningRemote;

  public constructor(remote: PlanningRemote) {
    this.remote = remote;
  }

  public execute(memberId: string): Promise<string> {
    return this.remote.regenerateJoinCode(memberId);
  }
}
