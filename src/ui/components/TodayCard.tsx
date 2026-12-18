import type { PlanningDay } from '../../application/useCases/planningDays';
import { ABSENCE_LABELS } from '../../domain/model/Absence';
import { formatTimeOfDay } from '../../domain/time/TimeOfDay';
import { addDays } from '../../domain/time/IsoDate';
import { formatLongDate, todayIso } from '../dates';
import { memberStyle } from '../memberStyle';
import { useAsync } from '../useAsync';
import { useHousehold } from '../useHousehold';
import { useUseCases } from '../useUseCases';

/** En haut du planning : la garde d'aujourd'hui et du prochain jour, avec la note du jour. */
/** `reloadKey` : change à chaque rechargement de la vue parente, pour suivre les saisies faites ici. */
export function TodayCard({ reloadKey }: { reloadKey?: unknown }) {
  const { getUpcomingDays } = useUseCases();
  const today = todayIso();
  const { data } = useAsync(() => getUpcomingDays.execute(today), [getUpcomingDays, today, reloadKey]);
  if (data === null) return null;

  const tomorrow = addDays(today, 1);
  const nextLabel = data.next.date === tomorrow ? 'Demain' : formatLongDate(data.next.date).split(' ')[0] ?? 'Prochain jour';
  return (
    <section className="today-card" aria-label="Aujourd'hui et prochain jour de garde">
      {data.today !== null && <DayLine label="Aujourd’hui" day={data.today} />}
      <DayLine label={capitalize(nextLabel)} day={data.next} />
    </section>
  );
}

function DayLine({ label, day }: { label: string; day: PlanningDay }) {
  const { memberById } = useHousehold();
  const color = day.status === 'shift' ? memberById(day.shift.authorId)?.color : undefined;
  const note = day.status === 'shift' ? day.shift.note?.trim() : undefined;
  return (
    <div className="today-card__day" style={memberStyle(color)}>
      <span className="today-card__label">{label}</span>
      <strong className="today-card__value">{describe(day)}</strong>
      {note !== undefined && note !== '' && (
        <p className="today-card__note">
          <span className="today-card__note-label">Note</span> {note}
        </p>
      )}
    </div>
  );
}

function describe(day: PlanningDay): string {
  switch (day.status) {
    case 'shift':
      return `${formatTimeOfDay(day.shift.start)} – ${formatTimeOfDay(day.shift.end)}`;
    case 'absence':
      return ABSENCE_LABELS[day.absence.kind];
    case 'holiday':
      return `Férié (${day.holidayName})`;
    case 'weekend':
      return 'Week-end';
    case 'empty':
      return 'Pas de garde prévue';
  }
}

const capitalize = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);
