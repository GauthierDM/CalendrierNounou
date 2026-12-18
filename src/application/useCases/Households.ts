import type { HouseholdDirectory, HouseholdRef } from '../ports/HouseholdDirectory';

export interface MyHouseholds {
  readonly households: readonly HouseholdRef[];
  readonly currentId: string | null;
}

/** Les familles de ce téléphone (une nounou peut garder pour plusieurs familles). */
export class ListMyHouseholds {
  private readonly directory: HouseholdDirectory;

  public constructor(directory: HouseholdDirectory) {
    this.directory = directory;
  }

  public execute(): MyHouseholds {
    return { households: this.directory.list(), currentId: this.directory.currentId() };
  }
}

export class SwitchHousehold {
  private readonly directory: HouseholdDirectory;

  public constructor(directory: HouseholdDirectory) {
    this.directory = directory;
  }

  public execute(id: string): void {
    this.directory.setCurrent(id);
  }
}
