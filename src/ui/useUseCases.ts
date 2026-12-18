import { useContext } from 'react';
import type { UseCases } from './composition';
import { UseCasesContext } from './useCasesContextValue';

export function useUseCases(): UseCases {
  const value = useContext(UseCasesContext);
  if (value === null) throw new Error('UseCasesProvider manquant');
  return value;
}
