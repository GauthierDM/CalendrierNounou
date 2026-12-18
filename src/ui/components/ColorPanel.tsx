import { MEMBER_COLORS } from '../../domain/model/Member';

interface ColorPanelProps {
  readonly value: string;
  readonly onChange: (hex: string) => void;
  /** Couleurs déjà prises par un autre parent. */
  readonly taken?: readonly string[];
}

export function ColorPanel({ value, onChange, taken = [] }: ColorPanelProps) {
  return (
    <fieldset className="color-panel">
      <legend>Votre couleur dans le planning</legend>
      <div className="color-panel__grid">
        {MEMBER_COLORS.map((c) => {
          const selected = c.hex === value;
          const unavailable = taken.includes(c.hex) && !selected;
          return (
            <button
              key={c.hex}
              type="button"
              className="color-panel__swatch"
              style={{ background: c.hex }}
              aria-label={unavailable ? `${c.name} (déjà prise)` : c.name}
              aria-pressed={selected}
              disabled={unavailable}
              onClick={() => onChange(c.hex)}
            >
              {selected && (
                <svg width="1.25rem" height="1.25rem" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 12l5 5L19 7" />
                </svg>
              )}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
