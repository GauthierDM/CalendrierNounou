import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { PlanningDay } from '../../application/useCases/planningDays';
import { DomainError } from '../../domain/DomainError';
import { ABSENCE_LABELS } from '../../domain/model/Absence';
import { latestEndOn } from '../../domain/rules/AvailabilityRules';
import type { WorkTimeAlert } from '../../domain/rules/ChildminderRules';
import { formatTimeOfDay, toInputValue, type TimeOfDay } from '../../domain/time/TimeOfDay';
import { formatLongDate } from '../dates';
import { useHousehold } from '../useHousehold';
import { useUseCases } from '../useUseCases';
import { TimeStepper } from './TimeStepper';

/** Détail d'un jour : formulaire pour un parent, lecture seule pour la nounou. */
export function DayPanel({ day, onSaved }: { day: PlanningDay; onSaved: (warnings: readonly WorkTimeAlert[]) => void }) {
  const { me, memberById } = useHousehold();
  const title = formatLongDate(day.date);

  if (day.status === 'holiday') return <InfoPanel title={title} text={`Jour férié : ${day.holidayName}.`} />;
  if (day.status === 'absence') {
    const who = memberById(day.absence.declaredBy)?.firstName ?? '';
    return <InfoPanel title={title} text={`${ABSENCE_LABELS[day.absence.kind]}, déclarée par ${who}.${day.absence.reason ? ` ${day.absence.reason}` : ''}`} />;
  }
  if (me.role === 'nanny') {
    if (day.status !== 'shift') return <InfoPanel title={title} text="Pas de garde prévue ce jour-là." />;
    const author = memberById(day.shift.authorId)?.firstName ?? '';
    return (
      <InfoPanel
        title={title}
        text={`${formatTimeOfDay(day.shift.start)} – ${formatTimeOfDay(day.shift.end)}, saisi par ${author}.${day.shift.note ? ` Note : ${day.shift.note}` : ''}`}
      />
    );
  }
  return <ShiftForm day={day} title={title} onSaved={onSaved} />;
}

function InfoPanel({ title, text }: { title: string; text: string }) {
  return (
    <section className="day-panel">
      <h2 className="day-panel__title">{title}</h2>
      <p className="day-panel__text">{text}</p>
    </section>
  );
}

function ShiftForm({ day, title, onSaved }: { day: PlanningDay; title: string; onSaved: (warnings: readonly WorkTimeAlert[]) => void }) {
  const { planShift, getUsualHours } = useUseCases();
  const { me } = useHousehold();
  const latest: TimeOfDay | undefined = latestEndOn(day.date);
  const existing = day.status === 'shift' ? day.shift : null;
  const [start, setStart] = useState(existing ? toInputValue(existing.start) : '08:00');
  const [end, setEnd] = useState(existing ? toInputValue(existing.end) : latest !== undefined ? toInputValue(latest) : '17:00');
  const [note, setNote] = useState(existing?.note ?? '');
  const [error, setError] = useState<string | null>(null);
  const [usualHint, setUsualHint] = useState(false);
  const touched = useRef(false);

  // Jour vide : on propose les horaires du même jour de la semaine précédente.
  useEffect(() => {
    if (existing !== null) return;
    let cancelled = false;
    void getUsualHours.execute(day.date).then((usual) => {
      if (cancelled || usual === null || touched.current) return;
      setStart(toInputValue(usual.start));
      setEnd(toInputValue(latest !== undefined && usual.end > latest ? latest : usual.end));
      setUsualHint(true);
    });
    return () => {
      cancelled = true;
    };
  }, [existing, getUsualHours, day.date, latest]);

  const changeStart = (value: string) => {
    touched.current = true;
    setStart(value);
  };
  const changeEnd = (value: string) => {
    touched.current = true;
    setEnd(value);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    try {
      const { warnings } = await planShift.execute({ date: day.date, start, end, authorId: me.id, note });
      onSaved(warnings);
    } catch (e) {
      setError(e instanceof DomainError ? e.message : "L'enregistrement a échoué.");
    }
  };

  return (
    <form className="day-panel" onSubmit={submit}>
      <h2 className="day-panel__title">{title}</h2>
      <div className="day-panel__times">
        <TimeStepper label="Arrivée" value={start} onChange={changeStart} />
        <TimeStepper label="Départ" value={end} onChange={changeEnd} {...(latest !== undefined ? { max: latest } : {})} />
      </div>
      {usualHint && <p className="field__hint">Horaires habituels de ce jour proposés : modifiez-les si besoin.</p>}
      {latest !== undefined && <p className="field__hint">Le mercredi, la garde s'arrête à {formatTimeOfDay(latest)} au plus tard.</p>}
      <label className="field">
        Note du jour (visible par tous)
        <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
      </label>
      {error !== null && <p className="form-error" role="alert">{error}</p>}
      <button type="submit" className="primary-button">Enregistrer</button>
    </form>
  );
}
