import type { ReactNode } from 'react';
import type { UseCases } from './composition';
import { UseCasesContext } from './useCasesContextValue';

export function UseCasesProvider({ value, children }: { value: UseCases; children: ReactNode }) {
  return <UseCasesContext value={value}>{children}</UseCasesContext>;
}
