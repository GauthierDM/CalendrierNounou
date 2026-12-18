import type { HouseholdDirectory, HouseholdRef } from '../../application/ports/HouseholdDirectory';

const LIST_KEY = 'planning-nounou.households';
const CURRENT_KEY = 'planning-nounou.householdId';

export class LocalStorageHouseholdDirectory implements HouseholdDirectory {
  public list(): HouseholdRef[] {
    try {
      const parsed: unknown = JSON.parse(localStorage.getItem(LIST_KEY) ?? '[]');
      return Array.isArray(parsed) ? (parsed as HouseholdRef[]) : [];
    } catch {
      return [];
    }
  }

  public currentId(): string | null {
    const id = localStorage.getItem(CURRENT_KEY);
    // Ancienne version : une seule famille, mémorisée sans la liste.
    if (id !== null && !this.list().some((h) => h.id === id)) this.save([...this.list(), { id, label: '' }]);
    return id;
  }

  public open(ref: HouseholdRef): void {
    this.save([...this.list().filter((h) => h.id !== ref.id), ref]);
    localStorage.setItem(CURRENT_KEY, ref.id);
  }

  public setCurrent(id: string): void {
    if (this.list().some((h) => h.id === id)) localStorage.setItem(CURRENT_KEY, id);
  }

  public rename(id: string, label: string): void {
    this.save(this.list().map((h) => (h.id === id ? { id, label } : h)));
  }

  public remove(id: string): void {
    const rest = this.list().filter((h) => h.id !== id);
    this.save(rest);
    if (localStorage.getItem(CURRENT_KEY) === id) {
      const next = rest[0];
      if (next === undefined) localStorage.removeItem(CURRENT_KEY);
      else localStorage.setItem(CURRENT_KEY, next.id);
    }
  }

  private save(list: readonly HouseholdRef[]): void {
    localStorage.setItem(LIST_KEY, JSON.stringify(list));
  }
}
