import { Fragment, useState, type ReactNode } from 'react';
import type { PlanningDay } from '../../application/useCases/planningDays';
import { fromParts, monthOf, yearOf, type IsoDate } from '../../domain/time/IsoDate';
import { formatDuration } from '../../domain/time/TimeOfDay';
import { AlertBanner } from '../components/AlertBanner';
import { MonthRecap } from '../components/MonthRecap';
import { TodayCard } from '../components/TodayCard';
import { WeekBar } from '../components/WeekBar';
import { contractMinutesOf, contractReached } from '../../domain/rules/ContractWeek';
import { useSwipe } from '../useSwipe';
import { DayPanel } from '../components/DayPanel';
import { Icon } from '../components/Icon';
import { InstallCard } from '../install/InstallCard';
import { ScreenHeader } from '../components/ScreenHeader';
import { formatDayMonth, formatLongDate, MONTH_NAMES } from '../dates';
import { ABSENCE_SHORT_LABELS } from '../../domain/model/Absence';
import { memberStyle } from '../memberStyle';
import { useAsync } from '../useAsync';
import { useHousehold } from '../useHousehold';
import { useUseCases } from '../useUseCases';

const WEEKDAYS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

interface MonthViewProps {
  readonly anchor: IsoDate;
  readonly onAnchorChange: (date: IsoDate) => void;
  readonly toggle: ReactNode;
  readonly onShowRules: () => void;
}

export function MonthView({ anchor, onAnchorChange, toggle, onShowRules }: MonthViewProps) {
  const { getMonthPlanning } = useUseCases();
  const { members, memberById, familyLabel } = useHousehold();
  const contractMinutes = contractMinutesOf(members);
  const year = yearOf(anchor);
  const month = monthOf(anchor);
  const { data: planning, refresh } = useAsync(() => getMonthPlanning.execute(year, month), [getMonthPlanning, year, month]);
  const [selected, setSelected] = useState<PlanningDay | null>(null);

  const shiftMonth = (delta: number) => {
    setSelected(null);
    const index = year * 12 + (month - 1) + delta;
    onAnchorChange(fromParts(Math.floor(index / 12), (index % 12) + 1, 1));
  };

  const monthName = MONTH_NAMES[month - 1] ?? '';
  const swipe = useSwipe(() => shiftMonth(-1), () => shiftMonth(1));

  return (
    <div className="screen">
      <ScreenHeader
        kicker={familyLabel === null ? 'Planning de garde' : `Chez ${familyLabel}`}
        title={`${monthName} ${year}`}
        actions={
          <>
            <button type="button" className="icon-button" aria-label="Règles légales" onClick={onShowRules}>
              <Icon name="info" />
            </button>
            <button type="button" className="icon-button" aria-label="Mois précédent" onClick={() => shiftMonth(-1)}>
              <Icon name="chevronLeft" />
            </button>
            <button type="button" className="icon-button" aria-label="Mois suivant" onClick={() => shiftMonth(1)}>
              <Icon name="chevronRight" />
            </button>
          </>
        }
      >
        {toggle}
      </ScreenHeader>

      <main className="screen__body screen__body--split">
        <div className="split__main" {...swipe}>
          <InstallCard />
          <TodayCard reloadKey={planning} />
          <section className="month-grid" aria-label="Calendrier du mois">
            {WEEKDAYS.map((d) => (
              <span key={d} className="month-grid__weekday">
                {d}
              </span>
            ))}
            {planning?.weeks.map((week, index) => (
              <Fragment key={week.monday}>
                {planning.days.slice(index * 7, index * 7 + 7).map((day) => (
                  <DayCell
                    key={day.date}
                    day={day}
                    color={day.status === 'shift' ? memberById(day.shift.authorId)?.color : undefined}
                    rest={day.status === 'empty' && contractReached(week.minutes, contractMinutes)}
                    selected={selected?.date === day.date}
                    onSelect={setSelected}
                  />
                ))}
                {week.minutes > 0 && <WeekBar minutes={week.minutes} contractMinutes={contractMinutes} />}
              </Fragment>
            ))}
          </section>

          <ul className="legend" aria-label="Légende">
            {members
              .filter((m) => m.role === 'parent')
              .map((m) => (
                <li key={m.id} style={memberStyle(m.color)}>
                  <span className="legend__swatch legend__swatch--member" />
                  Saisi par {m.firstName}
                </li>
              ))}
            <li>
              <span className="legend__swatch legend__swatch--nannyLeave" />
              Congé nounou
            </li>
            <li>
              <span className="legend__swatch legend__swatch--childAbsence" />
              Absent
            </li>
            <li>
              <span className="legend__swatch legend__swatch--childSick" />
              Malade
            </li>
          </ul>

          {planning !== null && (
            <p className="month-total">
              <span>Total {monthName.toLowerCase()}</span>
              <strong>
                {formatDuration(planning.totalMinutes)} · {planning.workedDays} jour{planning.workedDays > 1 ? 's' : ''}
              </strong>
            </p>
          )}
          {planning !== null && <MonthRecap planning={planning} month={month} title={`${monthName} ${year}`} />}
        </div>

        <div className="split__side">
          {planning?.weekAlerts.flatMap(({ monday, alerts }) =>
            alerts.map((alert, i) => <AlertBanner key={`${monday}-${i}`} alert={alert} prefix={`Semaine du ${formatDayMonth(monday)}`} />),
          )}

          {selected !== null && (
            <DayPanel
              key={selected.date}
              day={selected}
              onSaved={() => {
                setSelected(null);
                refresh();
              }}
            />
          )}
          {selected === null && <p className="split__hint">Touchez un jour pour voir ou saisir ses horaires.</p>}
        </div>
      </main>
    </div>
  );
}

interface DayCellProps {
  readonly day: PlanningDay;
  readonly color: string | undefined;
  /** Jour vide d'une semaine qui a déjà ses heures de contrat. */
  readonly rest: boolean;
  readonly selected: boolean;
  readonly onSelect: (day: PlanningDay) => void;
}

function DayCell({ day, color, rest, selected, onSelect }: DayCellProps) {
  const selectable = day.inScope && day.status !== 'weekend';
  const label =
    day.status === 'shift'
      ? formatDuration(day.shift.end - day.shift.start).replace(' h ', 'h')
      : day.status === 'holiday'
        ? 'Férié'
        : day.status === 'absence'
          ? ABSENCE_SHORT_LABELS[day.absence.kind]
          : rest
            ? 'Repos'
            : '';
  const className = [
    'day-cell',
    `day-cell--${day.status}`,
    day.status === 'absence' ? `day-cell--${day.absence.kind}` : '',
    rest ? 'day-cell--rest' : '',
    day.inScope ? '' : 'day-cell--outside',
    day.status === 'shift' && day.shift.note?.trim() ? 'day-cell--note' : '',
    selected ? 'day-cell--selected' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button
      type="button"
      className={className}
      style={memberStyle(color)}
      disabled={!selectable}
      onClick={() => onSelect(day)}
      aria-pressed={selected}
      aria-label={label ? `${formatLongDate(day.date)}, ${label}` : formatLongDate(day.date)}
    >
      <span className="day-cell__number">{Number(day.date.slice(8))}</span>
      <span className="day-cell__label">{label}</span>
    </button>
  );
}
