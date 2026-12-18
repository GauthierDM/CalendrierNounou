import { useState, type FormEvent } from 'react';
import { DomainError } from '../../domain/DomainError';
import { ABSENCE_CHOICE_LABELS, ABSENCE_LABELS, absenceKindsFor, canCancelAbsence, type Absence, type AbsenceKind } from '../../domain/model/Absence';
import type { LeaveSummary } from '../../application/useCases/GetLeaveSummary';
import { MAX_CONSECUTIVE_LEAVE_DAYS } from '../../domain/rules/LeaveRules';
import { frenchHolidays } from '../../domain/calendar/frenchHolidays';
import { addDays, daysBetween, yearOf } from '../../domain/time/IsoDate';
import { ScreenHeader } from '../components/ScreenHeader';
import { formatLongDate, formatShortDate, todayIso } from '../dates';
import { useAsync } from '../useAsync';
import { useHousehold } from '../useHousehold';
import { useUseCases } from '../useUseCases';

const HORIZON_DAYS = 366;
/** On garde visibles les absences récentes pour pouvoir corriger une erreur de saisie. */
const PAST_DAYS = 60;

const KIND_HINTS: Record<AbsenceKind, string> = {
  nannyLeave: 'Vos congés payés, comptés en jours ouvrables (du lundi au samedi, hors fériés).',
  childSick: 'Avec certificat médical, remis au plus tard au retour : non payé dans la limite de 5 jours sur 12 mois.',
  childAbsence: 'Absence non prévue au contrat (vacances, convenance) : la nounou reste payée.',
  familyClosure: 'Fermeture décidée par les parents : la nounou reste payée.',
};

export function AbsencesScreen() {
  const { listAbsences, cancelAbsence, getLeaveSummary } = useUseCases();
  const { me, memberById } = useHousehold();
  const [today] = useState(todayIso);
  const horizon = addDays(today, HORIZON_DAYS);
  const since = addDays(today, -PAST_DAYS);
  const { data: absences, refresh } = useAsync(() => listAbsences.execute(since, horizon), [listAbsences, today]);
  const { data: summary, refresh: refreshSummary } = useAsync(() => getLeaveSummary.execute(today), [getLeaveSummary, today]);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const reload = () => {
    refresh();
    refreshSummary();
  };

  const upcomingHolidays = [...frenchHolidays(yearOf(today)), ...frenchHolidays(yearOf(today) + 1)]
    .filter((h) => h.date >= today)
    .slice(0, 3);

  const cancel = async (absence: Absence) => {
    try {
      await cancelAbsence.execute(absence.id, { from: since, to: horizon }, me);
      reload();
    } catch (e) {
      setError(e instanceof DomainError ? e.message : "L'annulation a échoué.");
    }
  };

  return (
    <div className="screen">
      <ScreenHeader kicker={`Année ${yearOf(today)}`} title="Congés et absences" />
      <main className="screen__body">
        {summary?.showDateDeadline === true && (
          <p className="notice">
            Les dates des congés de l'année se fixent d'un commun accord avec la nounou, au plus tard le 1er mars.
          </p>
        )}
        {summary != null && <LeaveCounters summary={summary} />}
        {notice !== null && (
          <p className="notice" role="status">
            {notice}
          </p>
        )}
        {adding ? (
          <AbsenceForm
            onDone={(message) => {
              setAdding(false);
              setNotice(message);
              reload();
            }}
            onCancel={() => setAdding(false)}
          />
        ) : (
          <button type="button" className="primary-button" onClick={() => setAdding(true)}>
            Ajouter une absence
          </button>
        )}

        <h2 className="section-title">Récentes et à venir</h2>
        {absences?.length === 0 && <p className="empty-state">Aucune absence prévue.</p>}
        <ul className="card-list">
          {absences?.map((a) => {
            const days = daysBetween(a.from, a.to).length;
            return (
              <li key={a.id} className="card">
                <div className="card__head">
                  <span className="card__title">{ABSENCE_LABELS[a.kind]}</span>
                  <span className={a.kind === 'nannyLeave' ? 'tag tag--leave' : 'tag'}>{ABSENCE_CHOICE_LABELS[a.kind]}</span>
                </div>
                <span className="card__line">
                  {a.from === a.to ? formatLongDate(a.from) : `${formatShortDate(a.from)} → ${formatShortDate(a.to)}`} · {days} jour
                  {days > 1 ? 's' : ''}
                </span>
                <span className="card__meta">
                  {a.reason ? `${a.reason} · ` : ''}déclaré par {memberById(a.declaredBy)?.firstName ?? '?'}
                </span>
                {canCancelAbsence(a, me) && (
                  <button type="button" className="link-button" onClick={() => void cancel(a)}>
                    Annuler cette absence
                  </button>
                )}
              </li>
            );
          })}
        </ul>
        {error !== null && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        <h2 className="section-title">Jours fériés à venir</h2>
        <ul className="plain-list">
          {upcomingHolidays.map((h) => (
            <li key={h.date}>
              <span>{h.name}</span>
              <span>{formatShortDate(h.date)}</span>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}

function AbsenceForm({ onDone, onCancel }: { onDone: (notice: string | null) => void; onCancel: () => void }) {
  const { declareAbsence } = useUseCases();
  const { me } = useHousehold();
  const kinds = absenceKindsFor(me.role);
  const [kind, setKind] = useState<AbsenceKind>(kinds[0] ?? 'childSick');
  const [from, setFrom] = useState(() => todayIso() as string);
  const [to, setTo] = useState(() => todayIso() as string);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    try {
      const result = await declareAbsence.execute({ kind, from, to, declaredBy: me.id, reason });
      onDone(
        result.longLeaveWarning
          ? `Congé enregistré. Attention : plus de ${MAX_CONSECUTIVE_LEAVE_DAYS} jours ouvrables d'affilée ne sont possibles que par dérogation.`
          : null,
      );
    } catch (e) {
      setError(e instanceof DomainError ? e.message : "L'enregistrement a échoué.");
    }
  };

  return (
    <form className="day-panel" onSubmit={submit}>
      <h2 className="day-panel__title">Nouvelle absence</h2>
      {kinds.length > 1 && (
        <div className="segmented" role="radiogroup" aria-label="Type d'absence">
          {kinds.map((k) => (
            <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k)}>
              {ABSENCE_CHOICE_LABELS[k]}
            </button>
          ))}
        </div>
      )}
      <p className="field__hint">{KIND_HINTS[kind]}</p>
      <div className="day-panel__times">
        <label className="field">
          Du
          <input
            type="date"
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
              if (e.target.value > to) setTo(e.target.value);
            }}
            required
          />
        </label>
        <label className="field">
          Au
          <input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} required />
        </label>
      </div>
      <label className="field">
        Motif (facultatif)
        <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={80} />
      </label>
      <p className="field__hint">Les journées de garde déjà saisies sur cette période seront retirées.</p>
      {error !== null && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="button-row">
        <button type="button" className="secondary-button" onClick={onCancel}>
          Annuler
        </button>
        <button type="submit" className="primary-button">
          Enregistrer
        </button>
      </div>
    </form>
  );
}

/** Compteurs légaux : congés de la nounou et jours de maladie non payés. */
function LeaveCounters({ summary }: { summary: LeaveSummary }) {
  const leaveOver = summary.nannyLeaveDays > summary.annualLeaveDays;
  const sickOver = summary.sickDays > summary.sickDaysLimit;
  const percent = (value: number, max: number) => `${Math.min(100, (value / max) * 100)}%`;
  return (
    <div className="counter-list">
      <section className={leaveOver ? 'counter counter--over' : 'counter'} aria-label="Congés de la nounou">
        <span className="counter__label">
          Congés posés depuis le 1er juin {yearOf(summary.leaveYear.from)}
        </span>
        <span className="counter__value">
          {summary.nannyLeaveDays} <small>/ {summary.annualLeaveDays} jours ouvrables</small>
        </span>
        <span className="counter__bar">
          <span className="counter__fill" style={{ width: percent(summary.nannyLeaveDays, summary.annualLeaveDays) }} />
        </span>
        <p className="counter__hint">30 jours au maximum par an. Au-delà, congés complémentaires non payés.</p>
      </section>
      <section className={sickOver ? 'counter counter--over' : 'counter'} aria-label="Enfant malade">
        <span className="counter__label">Enfant malade, 12 derniers mois</span>
        <span className="counter__value">
          {summary.sickDays} <small>/ {summary.sickDaysLimit} jours non payés</small>
        </span>
        <span className="counter__bar">
          <span className="counter__fill" style={{ width: percent(summary.sickDays, summary.sickDaysLimit) }} />
        </span>
        <p className="counter__hint">
          {sickOver ? 'Limite dépassée : les jours au-delà de 5 sont payés.' : 'Au-delà de 5 jours, le salaire est dû.'}
        </p>
      </section>
    </div>
  );
}
