import { useId } from 'react';
import { DomainError } from '../../domain/DomainError';
import { parseTimeOfDay, stepTimeOfDay, toInputValue, type TimeOfDay } from '../../domain/time/TimeOfDay';

interface TimeStepperProps {
  readonly label: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
  /** Heure maximale autorisée (ex. 13:00 le mercredi). */
  readonly max?: TimeOfDay;
}

/** Champ heure avec flèches haut/bas, pas de 30 minutes. La saisie au clavier reste possible. */
export function TimeStepper({ label, value, onChange, max }: TimeStepperProps) {
  const id = useId();

  const step = (direction: 1 | -1) => {
    try {
      const next = stepTimeOfDay(parseTimeOfDay(value), direction);
      onChange(toInputValue(max !== undefined && next > max ? max : next));
    } catch (e) {
      // Valeur en cours de frappe (ex. « 08: ») : on repart de 08:00.
      if (e instanceof DomainError) onChange('08:00');
      else throw e;
    }
  };

  const atMax = max !== undefined && value >= toInputValue(max);

  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="time-stepper">
        <input id={id} type="time" step={1800} value={value} max={max !== undefined ? toInputValue(max) : undefined} onChange={(e) => onChange(e.target.value)} required />
        <div className="time-stepper__arrows">
          <button type="button" aria-label={`${label} : 30 minutes plus tard`} onClick={() => step(1)} disabled={atMax}>
            <svg width="1rem" height="1rem" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 15l6-6 6 6" /></svg>
          </button>
          <button type="button" aria-label={`${label} : 30 minutes plus tôt`} onClick={() => step(-1)}>
            <svg width="1rem" height="1rem" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
          </button>
        </div>
      </div>
    </div>
  );
}
