import type { HouseholdSnapshot } from './PlanningRemote';

/** Remplace toutes les données locales par celles du serveur. */
export interface LocalSnapshotStore {
  replaceAll(snapshot: HouseholdSnapshot): Promise<void>;
}
