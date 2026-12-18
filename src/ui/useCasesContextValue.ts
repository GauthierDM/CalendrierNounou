import { createContext } from 'react';
import type { UseCases } from './composition';

export const UseCasesContext = createContext<UseCases | null>(null);
