import { useState } from 'react';
import { promptInstall } from './installPrompt';
import { useInstallMode } from './useInstall';

const DISMISS_KEY = 'planning-nounou.installDismissed';

interface InstallCardProps {
  /** Premier lancement : on insiste, car sur iPhone l'appli installée ne partage pas les données de Safari. */
  readonly beforeSetup?: boolean;
  /** Toujours visible (onglet Compte), même après « Plus tard ». */
  readonly persistent?: boolean;
}

/** Propose d'ajouter l'icône sur l'écran d'accueil du téléphone. */
export function InstallCard({ beforeSetup = false, persistent = false }: InstallCardProps) {
  const mode = useInstallMode();
  const [dismissed, setDismissed] = useState(() => localStorage.getItem(DISMISS_KEY) === '1');

  if (mode === 'installed') return null;
  if (dismissed && !persistent && !beforeSetup) return null;

  const dismiss = () => {
    localStorage.setItem(DISMISS_KEY, '1');
    setDismissed(true);
  };

  return (
    <section className="install-card" aria-label="Installer l'application">
      <img className="install-card__icon" src={`${import.meta.env.BASE_URL}pwa-192.png`} alt="" />
      <div className="install-card__content">
        <h2 className="install-card__title">Installer l'application</h2>
        {mode === 'prompt' && (
          <p className="install-card__text">Ajoutez l'icône sur votre téléphone : l'appli s'ouvrira en plein écran, même sans réseau.</p>
        )}
        {mode === 'ios' && (
          <ol className="install-card__steps">
            <li>
              Touchez <strong>Partager</strong> <span aria-hidden="true">(le carré avec une flèche vers le haut)</span> en bas de Safari.
            </li>
            <li>
              Choisissez <strong>Sur l'écran d'accueil</strong>, puis <strong>Ajouter</strong>.
            </li>
            {beforeSetup && (
              <li>
                <strong>Ouvrez l'appli depuis la nouvelle icône</strong> pour continuer : sur iPhone, ce qui est fait dans Safari ne la
                suit pas.
              </li>
            )}
          </ol>
        )}
        {mode === 'manual' && (
          <p className="install-card__text">
            Dans le menu du navigateur (⋮), choisissez <strong>Installer l'application</strong> ou <strong>Ajouter à l'écran d'accueil</strong>.
          </p>
        )}
        <div className="install-card__actions">
          {mode === 'prompt' && (
            <button type="button" className="primary-button" onClick={() => void promptInstall()}>
              Installer
            </button>
          )}
          {!persistent && !beforeSetup && (
            <button type="button" className="link-button" onClick={dismiss}>
              Plus tard
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
