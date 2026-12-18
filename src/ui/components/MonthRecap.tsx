import type { MonthPlanning } from '../../application/useCases/GetMonthPlanning';
import { ABSENCE_LABELS, type AbsenceKind } from '../../domain/model/Absence';
import { CHILDMINDER_LIMITS } from '../../domain/rules/ChildminderRules';
import { addDays, monthOf } from '../../domain/time/IsoDate';
import { formatDuration } from '../../domain/time/TimeOfDay';
import { formatDayMonth } from '../dates';
import { useHousehold } from '../useHousehold';

interface MonthRecapProps {
  readonly planning: MonthPlanning;
  readonly month: number;
  readonly title: string;
}

/** Récap du mois à partager (texte) ou imprimer en PDF. Une semaine compte pour le mois de son jeudi. */
export function MonthRecap({ planning, month, title }: MonthRecapProps) {
  const { members } = useHousehold();
  const weeks = planning.weeks.filter((w) => monthOf(addDays(w.monday, 3)) === month && w.minutes > 0);
  const majoredMinutes = weeks.reduce((sum, w) => sum + Math.max(0, w.minutes - CHILDMINDER_LIMITS.weeklyConventionalMinutes), 0);
  const absences = Object.entries(planning.absenceDays) as [AbsenceKind, number][];
  const nanny = members.find((m) => m.role === 'nanny')?.firstName ?? 'la nounou';

  const lines = [
    `Récap ${title} – garde par ${nanny}`,
    `Heures : ${formatDuration(planning.totalMinutes)} sur ${planning.workedDays} jour${planning.workedDays > 1 ? 's' : ''}`,
    `Heures au-delà de 45 h (majorées) : ${formatDuration(majoredMinutes)}`,
    ...weeks.map((w) => `  Semaine du ${formatDayMonth(w.monday)} : ${formatDuration(w.minutes)}`),
    ...absences.map(([kind, days]) => `${ABSENCE_LABELS[kind]} : ${days} jour${days > 1 ? 's' : ''}`),
  ];
  const text = lines.join('\n');

  const share = async () => {
    if (navigator.share !== undefined) {
      await navigator.share({ title: `Récap ${title}`, text }).catch(() => undefined);
    } else {
      await navigator.clipboard.writeText(text);
    }
  };

  return (
    <details className="recap">
      <summary className="recap__summary">Récap de {title.toLowerCase()}</summary>
      <pre className="recap__text">{text}</pre>
      <div className="recap__actions">
        <button type="button" className="secondary-button" onClick={() => void share()}>
          Partager
        </button>
        <button type="button" className="secondary-button" onClick={() => window.print()}>
          Imprimer / PDF
        </button>
      </div>
    </details>
  );
}
