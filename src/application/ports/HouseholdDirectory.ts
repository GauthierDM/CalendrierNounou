/** Un planning (une famille) auquel ce téléphone est rattaché. */
export interface HouseholdRef {
  readonly id: string;
  /** Ex. « Claire et Marc » : prénoms des parents, mis à jour à chaque synchro. */
  readonly label: string;
}

/** Familles connues de ce téléphone et famille affichée. */
export interface HouseholdDirectory {
  list(): HouseholdRef[];
  currentId(): string | null;
  /** Ajoute (ou renomme) une famille et l'affiche. */
  open(ref: HouseholdRef): void;
  setCurrent(id: string): void;
  rename(id: string, label: string): void;
  remove(id: string): void;
}
