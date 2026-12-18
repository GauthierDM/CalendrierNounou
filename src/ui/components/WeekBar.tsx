import { CHILDMINDER_LIMITS } from '../../domain/rules/ChildminderRules';
import { formatDuration } from '../../domain/time/TimeOfDay';

/** Total de la semaine sous sa ligne du calendrier : la barre se remplit vers 48 h, orange après 45 h. */
export function WeekBar({ minutes }: { minutes: number }) {
  const max = CHILDMINDER_LIMITS.weeklyMaxMinutes;
  const level = minutes > max ? 'over' : minutes > CHILDMINDER_LIMITS.weeklyConventionalMinutes ? 'majored' : 'ok';
  return (
    <div className={`week-bar week-bar--${level}`} aria-label={`Total de la semaine : ${formatDuration(minutes)} sur 48 h`}>
      <span className="week-bar__track">
        <span className="week-bar__fill" style={{ width: `${Math.min(100, (minutes / max) * 100)}%` }} />
      </span>
      <span className="week-bar__value">{formatDuration(minutes)} / 48 h</span>
    </div>
  );
}
