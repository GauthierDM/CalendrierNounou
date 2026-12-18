import { DomainError } from '../../domain/DomainError';
import type { PlanningRemote } from '../ports/PlanningRemote';

const CODE_PATTERN = /^[A-HJ-NP-Z2-9]{6}$/;

export function normalizeJoinCode(raw: string): string {
  return raw.replace(/[\s-]/g, '').toUpperCase();
}

/**
 * La nounou (ou le second parent) rejoint un planning avec le code reçu.
 * Le planning devient la famille affichée ; ses données arrivent à la synchro suivante.
 */
export class JoinHousehold {
  private readonly remote: PlanningRemote;

  public constructor(remote: PlanningRemote) {
    this.remote = remote;
  }

  public async execute(rawCode: string): Promise<string> {
    const code = normalizeJoinCode(rawCode);
    if (!CODE_PATTERN.test(code)) throw new DomainError('Le code fait 6 caractères (lettres et chiffres).');
    return this.remote.joinWithCode(code);
  }
}
