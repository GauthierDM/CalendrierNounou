import { useCallback, useContext, useEffect, useState } from 'react';
import { HouseholdContext } from './householdContextValue';

/** Charge une donnée asynchrone et la recharge quand `deps` ou `refresh()` change. */
export function useAsync<T>(load: () => Promise<T>, deps: readonly unknown[]): { data: T | null; refresh: () => void } {
  const [data, setData] = useState<T | null>(null);
  const [version, setVersion] = useState(0);
  // Recharge aussi quand des données arrivent d'un autre téléphone.
  const dataVersion = useContext(HouseholdContext)?.dataVersion ?? 0;

  useEffect(() => {
    let cancelled = false;
    void load().then((result) => {
      if (!cancelled) setData(result);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- deps explicites fournies par l'appelant
  }, [...deps, version, dataVersion]);

  const refresh = useCallback(() => setVersion((v) => v + 1), []);
  return { data, refresh };
}
