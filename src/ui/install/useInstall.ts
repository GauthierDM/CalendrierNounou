import { useSyncExternalStore } from 'react';
import { canPromptInstall, isAppleMobile, isInstalled, subscribeInstall } from './installPrompt';

export type InstallMode = 'installed' | 'prompt' | 'ios' | 'manual';

/** Comment proposer l'installation sur cet appareil. */
export function useInstallMode(): InstallMode {
  const canPrompt = useSyncExternalStore(subscribeInstall, canPromptInstall);
  if (isInstalled()) return 'installed';
  if (canPrompt) return 'prompt';
  return isAppleMobile() ? 'ios' : 'manual';
}
