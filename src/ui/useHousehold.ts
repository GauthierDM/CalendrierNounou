import { useContext } from 'react';
import { HouseholdContext, type HouseholdState } from './householdContextValue';

export function useHousehold(): HouseholdState {
  const value = useContext(HouseholdContext);
  if (value === null) throw new Error('HouseholdContext manquant');
  return value;
}
