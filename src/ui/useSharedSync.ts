import { useEffect, useState } from 'react';
import type { SyncStatus } from '../application/services/HouseholdSync';
import type { SharingUseCases } from './composition';

/**
 * Lance la synchronisation au démarrage, au retour au premier plan, au retour du
 * réseau et à chaque changement fait sur un autre téléphone. Appelle onSynced après chaque passage réussi.
 */
export function useSharedSync(sharing: SharingUseCases | null, linked: boolean, onSynced: () => void): SyncStatus | null {
  const [status, setStatus] = useState<SyncStatus | null>(null);

  useEffect(() => {
    if (sharing === null || !linked) return;
    const { sync } = sharing;
    const unsubscribeSync = sync.subscribe((next) => {
      setStatus(next);
      if (next === 'synced') onSynced();
    });
    const runNow = () => void sync.run();
    const onVisible = () => {
      if (document.visibilityState === 'visible') runNow();
    };
    const unsubscribeRemote = sharing.onRemoteChange(() => sync.requestSoon(300));
    window.addEventListener('online', runNow);
    document.addEventListener('visibilitychange', onVisible);
    runNow();
    return () => {
      unsubscribeSync();
      unsubscribeRemote();
      window.removeEventListener('online', runNow);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [sharing, linked, onSynced]);

  return sharing === null ? null : status;
}
