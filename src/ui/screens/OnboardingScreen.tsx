import { useState, type FormEvent } from 'react';
import { DomainError } from '../../domain/DomainError';
import { MEMBER_COLORS, type Member } from '../../domain/model/Member';
import { ColorPanel } from '../components/ColorPanel';
import { useUseCases } from '../useUseCases';

interface OnboardingScreenProps {
  readonly onDone: (members: readonly Member[]) => void;
  readonly onBack?: () => void;
}

export function OnboardingScreen({ onDone, onBack }: OnboardingScreenProps) {
  const { setUpHousehold } = useUseCases();
  const [firstName, setFirstName] = useState('');
  const [color, setColor] = useState<string>(MEMBER_COLORS[0].hex);
  const [secondParent, setSecondParent] = useState('');
  const [nanny, setNanny] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const members = await setUpHousehold.execute({
        parentFirstName: firstName,
        parentColor: color,
        secondParentFirstName: secondParent,
        nannyFirstName: nanny,
      });
      onDone(members);
    } catch (e) {
      setError(e instanceof DomainError ? e.message : 'La configuration a échoué.');
      setBusy(false);
    }
  };

  return (
    <form className="onboarding" onSubmit={submit}>
      {onBack !== undefined && (
        <button type="button" className="link-button" onClick={onBack}>
          Retour
        </button>
      )}
      <div className="onboarding__intro">
        <h1 className="onboarding__title">Qui remplit le planning ?</h1>
        <p className="onboarding__text">Les prénoms remplacent « parent 1 » et « parent 2 » partout dans l'appli.</p>
      </div>

      <label className="field">
        Votre prénom
        <input value={firstName} onChange={(e) => setFirstName(e.target.value)} autoComplete="given-name" required maxLength={30} />
      </label>
      <ColorPanel value={color} onChange={setColor} />

      <div className="onboarding__optional">
        <label className="field">
          Deuxième parent (facultatif)
          <input value={secondParent} onChange={(e) => setSecondParent(e.target.value)} placeholder="Prénom" maxLength={30} />
          <span className="field__hint">Il rejoindra avec un code et choisira sa couleur depuis son téléphone.</span>
        </label>
        <label className="field">
          Prénom de la nounou
          <input value={nanny} onChange={(e) => setNanny(e.target.value)} placeholder="Prénom" maxLength={30} />
        </label>
      </div>

      {error !== null && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="primary-button onboarding__submit" disabled={busy}>
        {busy ? 'Création…' : 'Continuer'}
      </button>
    </form>
  );
}
