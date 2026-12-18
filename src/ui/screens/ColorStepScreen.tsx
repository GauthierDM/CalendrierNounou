import { useState } from 'react';
import { DomainError } from '../../domain/DomainError';
import { ColorPanel } from '../components/ColorPanel';
import { useHousehold } from '../useHousehold';
import { useUseCases } from '../useUseCases';

/** Posé par JoinScreen : le parent qui vient de rejoindre choisit sa couleur avant d'entrer. */
export const PICK_COLOR_KEY = 'planning-nounou.pickColor';

/** Étape unique après avoir rejoint un planning en tant que parent. */
export function ColorStepScreen({ onDone }: { onDone: () => void }) {
  const { changeMyColor } = useUseCases();
  const { me, members, refresh } = useHousehold();
  const taken = members.filter((m) => m.id !== me.id && m.role === 'parent').map((m) => m.color);
  const [color, setColor] = useState(me.color);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      if (color !== me.color) await changeMyColor.execute(me.id, color);
      localStorage.removeItem(PICK_COLOR_KEY);
      refresh();
      onDone();
    } catch (e) {
      setError(e instanceof DomainError ? e.message : 'Impossible d’enregistrer la couleur.');
      setBusy(false);
    }
  };

  return (
    <div className="onboarding">
      <div className="onboarding__intro">
        <h1 className="onboarding__title">Bienvenue, {me.firstName}</h1>
        <p className="onboarding__text">Choisissez votre couleur : vos journées apparaîtront ainsi dans le planning. Vous pourrez la changer dans l’onglet Compte.</p>
      </div>
      <ColorPanel value={color} taken={taken} onChange={setColor} />
      {error !== null && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <button type="button" className="primary-button onboarding__submit" disabled={busy} onClick={() => void confirm()}>
        Continuer
      </button>
    </div>
  );
}
