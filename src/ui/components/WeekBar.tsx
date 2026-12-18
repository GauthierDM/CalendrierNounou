import { CHILDMINDER_LIMITS } from '../../domain/rules/ChildminderRules';
import { complementaryMinutes } from '../../domain/rules/ContractWeek';
import { formatDuration } from '../../domain/time/TimeOfDay';

/**
 * Total de la semaine sous sa ligne du calendrier : la barre se remplit vers 48 h, orange après 45 h.
 * Au-delà des heures du contrat, on signale les heures complémentaires payées en plus.
 */
export function WeekBar({ minutes, contractMinutes }: { minutes: number; contractMinutes: number | null }) {
  const max = CHILDMINDER_LIMITS.weeklyMaxMinutes;
  const level = minutes > max ? 'over' : minutes > CHILDMINDER_LIMITS.weeklyConventionalMinutes ? 'majored' : 'ok';
  const extra = complementaryMinutes(minutes, contractMinutes);
  return (
    <div className={`week-bar week-bar--${level}`} aria-label={`Total de la semaine : ${formatDuration(minutes)} sur 48 h`}>
      <span className="week-bar__track">
        <span className="week-bar__fill" style={{ width: `${Math.min(100, (minutes / max) * 100)}%` }} />
      </span>
      <span className="week-bar__value">{formatDuration(minutes)} / 48 h</span>
      {extra > 0 && contractMinutes !== null && (
        <span className="week-bar__extra" role="note">
          Contrat de {formatDuration(contractMinutes)} dépassé : {formatDuration(extra)} complémentaire{extra >= 120 ? 's' : ''}, payée
          {extra >= 120 ? 's' : ''} en plus.
        </span>
      )}
    </div>
  );
}
