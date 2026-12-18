import { useState } from 'react';
import { DomainError } from '../../domain/DomainError';
import type { PushPermission } from '../../application/ports/PushChannel';
import { Icon } from '../components/Icon';
import { useInstallMode } from '../install/useInstall';
import { useHousehold } from '../useHousehold';
import { useUseCases } from '../useUseCases';

/** Abonnement enregistré pour ce membre sur ce téléphone (évite de reproposer le bouton). */
const enabledKey = (memberId: string) => `planning-nounou.pushEnabled.${memberId}`;

/**
 * Propose de faire sonner le téléphone quand le planning change.
 * Rien n'est affiché si le serveur de notifications n'est pas configuré (pas de clé VAPID).
 */
export function PushCard() {
  const { sharing } = useUseCases();
  const { me } = useHousehold();
  const installMode = useInstallMode();
  const enablePush = sharing?.enablePush ?? null;
  const [permission, setPermission] = useState<PushPermission>(() => enablePush?.permission() ?? 'unsupported');
  const [enabled, setEnabled] = useState(() => localStorage.getItem(enabledKey(me.id)) === '1');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (enablePush === null) return null;
  if (enabled && permission === 'granted') {
    return <p className="field__hint">Notifications activées sur ce téléphone.</p>;
  }

  const enable = async () => {
    setBusy(true);
    setError(null);
    try {
      await enablePush.execute(me.id);
      localStorage.setItem(enabledKey(me.id), '1');
      setEnabled(true);
    } catch (e) {
      setError(e instanceof DomainError ? e.message : 'Impossible d’activer les notifications pour le moment.');
    } finally {
      setPermission(enablePush.permission());
      setBusy(false);
    }
  };

  // Sur iPhone, les notifications n'existent que dans l'appli installée.
  const needsInstall = permission === 'unsupported' && installMode === 'ios';

  return (
    <section className="install-card" aria-label="Notifications">
      <span className="push-card__icon">
        <Icon name="bell" />
      </span>
      <div className="install-card__content">
        <h2 className="install-card__title">Être prévenu des changements</h2>
        {needsInstall && (
          <p className="install-card__text">Installez d’abord l’appli sur l’écran d’accueil, puis ouvrez-la depuis l’icône pour activer les notifications.</p>
        )}
        {permission === 'unsupported' && !needsInstall && (
          <p className="install-card__text">Ce navigateur ne permet pas les notifications. Les changements restent visibles dans l’onglet Activité.</p>
        )}
        {permission === 'denied' && (
          <p className="install-card__text">Les notifications sont bloquées. Autorisez-les dans les réglages du téléphone pour cette appli.</p>
        )}
        {(permission === 'default' || permission === 'granted') && (
          <>
            <p className="install-card__text">Le téléphone sonne quand quelqu’un modifie le planning, même appli fermée.</p>
            <div className="install-card__actions">
              <button type="button" className="primary-button" disabled={busy} onClick={() => void enable()}>
                {busy ? 'Activation…' : 'Activer les notifications'}
              </button>
            </div>
          </>
        )}
        {error !== null && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </section>
  );
}
