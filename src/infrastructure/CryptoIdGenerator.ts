import type { IdGenerator } from '../application/ports/IdGenerator';

export class CryptoIdGenerator implements IdGenerator {
  public next(): string {
    return crypto.randomUUID();
  }
}
