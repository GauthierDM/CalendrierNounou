/** Erreur métier : règle violée, message prêt à afficher. */
export class DomainError extends Error {
  public constructor(message: string) {
    super(message);
    this.name = 'DomainError';
  }
}
