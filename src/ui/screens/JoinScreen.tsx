import { useState, type FormEvent } from 'react';
import { DomainError } from '../../domain/DomainError';
import { useUseCases } from '../useUseCases';
import { PICK_COLOR_KEY } from './ColorStepScreen';

/** La nounou (ou le second parent) saisit le code reçu d'un parent. */
interface JoinScreenProps {
  readonly onBack: () => void;
  readonly onDone: () => void;
  /** Vrai quand ce téléphone suit déjà une famille (nounou qui en ajoute une). */
  readonly another?: boolean;
}

export function JoinScreen({ onBack, onDone, another = false }: JoinScreenProps) {
  const { sharing } = useUseCases();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (sharing === null) return;
    setBusy(true);
    setError(null);
    try {
      await sharing.joinHousehold.execute(code);
      // Un parent choisira sa couleur à l'ouverture du planning (sans effet pour la nounou).
      localStorage.setItem(PICK_COLOR_KEY, '1');
      onDone();
    } catch (e) {
      setError(e instanceof DomainError ? e.message : 'Impossible de rejoindre le planning. Vérifiez la connexion internet.');
      setBusy(false);
    }
  };

  return (
    <form className="onboarding" onSubmit={submit}>
      <button type="button" className="link-button" onClick={onBack}>
        Retour
      </button>
      <div className="onboarding__intro">
        <h1 className="onboarding__title">{another ? 'Ajouter une famille' : 'Rejoindre un planning'}</h1>
        <p className="onboarding__text">
          {another
            ? 'Saisissez le code reçu d’un parent de la nouvelle famille. Vous passerez d’une famille à l’autre depuis l’onglet Compte.'
            : 'Saisissez le code à 6 caractères reçu d’un parent. Il ne sert qu’une fois et relie ce téléphone au planning.'}
        </p>
      </div>

      <label className="field">
        Code d'invitation
        <input
          className="code-input"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          autoComplete="one-time-code"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          inputMode="text"
          maxLength={8}
          placeholder="ABC123"
          required
        />
        <span className="field__hint">Pas besoin d'e-mail ni de mot de passe.</span>
      </label>

      {error !== null && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="primary-button onboarding__submit" disabled={busy}>
        {busy ? 'Connexion…' : 'Rejoindre le planning'}
      </button>
    </form>
  );
}
