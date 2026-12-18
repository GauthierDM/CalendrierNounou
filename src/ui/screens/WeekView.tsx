import { useState, type ReactNode } from 'react';
import type { PlanningDay } from '../../application/useCases/planningDays';
import { DomainError } from '../../domain/DomainError';
import { ABSENCE_LABELS } from '../../domain/model/Absence';
import { addDays, monthOf, type IsoDate } from '../../domain/time/IsoDate';
import { formatDuration, formatTimeOfDay } from '../../domain/time/TimeOfDay';
import { AlertBanner } from '../components/AlertBanner';
import { TodayCard } from '../components/TodayCard';
import { WeekBar } from '../components/WeekBar';
import { contractMinutesOf, contractReached } from '../../domain/rules/ContractWeek';
import { useSwipe } from '../useSwipe';
import { DayPanel } from '../components/DayPanel';
import { Icon } from '../components/Icon';
import { InstallCard } from '../install/InstallCard';
import { ScreenHeader } from '../components/ScreenHeader';
import { formatDayMonth, MONTH_NAMES } from '../dates';
import { memberStyle } from '../memberStyle';
import { useAsync } from '../useAsync';
import { useHousehold } from '../useHousehold';
import { useUseCases } from '../useUseCases';

const WEEKDAY_SHORT = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

interface WeekViewProps {
  readonly anchor: IsoDate;
  readonly onAnchorChange: (date: IsoDate) => void;
  readonly toggle: ReactNode;
  readonly onShowRules: () => void;
}

export function WeekView({ anchor, onAnchorChange, toggle, onShowRules }: WeekViewProps) {
  const { getWeekSummary, copyWeek } = useUseCases();
  const { me, members, memberById, familyLabel } = useHousehold();
  const contractMinutes = contractMinutesOf(members);
  const { data: week, refresh } = useAsync(() => getWeekSummary.execute(anchor), [getWeekSummary, anchor]);
  const restWeek = week !== null && contractReached(week.totalMinutes, contractMinutes);
  const [selected, setSelected] = useState<PlanningDay | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const move = (deltaWeeks: number) => {
    setSelected(null);
    setMessage(null);
    onAnchorChange(addDays(anchor, deltaWeeks * 7));
  };

  const copyToNextWeek = async () => {
    try {
      const { copied, skipped } = await copyWeek.execute(anchor, me.id);
      setMessage(
        `${copied} journée${copied > 1 ? 's' : ''} copiée${copied > 1 ? 's' : ''} sur la semaine suivante${skipped > 0 ? `, ${skipped} ignorée${skipped > 1 ? 's' : ''} (férié, absence ou déjà saisie)` : ''}.`,
      );
    } catch (e) {
      setMessage(e instanceof DomainError ? e.message : 'La copie a échoué.');
    }
  };

  const monday = week?.monday ?? anchor;
  const sunday = addDays(monday, 6);
  const title =
    monthOf(monday) === monthOf(sunday)
      ? `${Number(monday.slice(8))} – ${Number(sunday.slice(8))} ${(MONTH_NAMES[monthOf(sunday) - 1] ?? '').toLowerCase()}`
      : `${formatDayMonth(monday)} – ${formatDayMonth(sunday)}`;
  const workdays = week?.days.slice(0, 5) ?? [];
  const swipe = useSwipe(() => move(-1), () => move(1));

  return (
    <div className="screen">
      <ScreenHeader
        kicker={familyLabel === null ? 'Semaine' : `Semaine · chez ${familyLabel}`}
        title={title}
        actions={
          <>
            <button type="button" className="icon-button" aria-label="Règles légales" onClick={onShowRules}>
              <Icon name="info" />
            </button>
            <button type="button" className="icon-button" aria-label="Semaine précédente" onClick={() => move(-1)}>
              <Icon name="chevronLeft" />
            </button>
            <button type="button" className="icon-button" aria-label="Semaine suivante" onClick={() => move(1)}>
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
          <TodayCard reloadKey={week} />
          {week?.alerts.map((alert, i) => (
            <AlertBanner key={i} alert={alert} />
          ))}

          <ul className="week-list">
            {workdays.map((day, i) => (
              <li key={day.date}>
                <button type="button" className="week-row" onClick={() => setSelected(day)} aria-pressed={selected?.date === day.date}>
                  <span className="week-row__date">
                    <span className="week-row__weekday">{WEEKDAY_SHORT[i]}</span>
                    <span className="week-row__day">{Number(day.date.slice(8))}</span>
                  </span>
                  <WeekRowContent day={day} rest={restWeek && day.status === 'empty'} contractMinutes={contractMinutes} authorName={day.status === 'shift' ? memberById(day.shift.authorId)?.firstName : undefined} />
                  {day.status === 'shift' && (
                    <span className="pill" style={memberStyle(memberById(day.shift.authorId)?.color)}>
                      {formatDuration(day.shift.end - day.shift.start)}
                    </span>
                  )}
                </button>
              </li>
            ))}
            <li className="week-weekend">Week-end</li>
          </ul>

          {week !== null && (
            <p className="month-total">
              <span>Total de la semaine</span>
              <strong>{formatDuration(week.totalMinutes)}</strong>
            </p>
          )}
          {week !== null && week.totalMinutes > 0 && <WeekBar minutes={week.totalMinutes} contractMinutes={contractMinutes} />}

          {me.role === 'parent' && (
            <button type="button" className="secondary-button" onClick={() => void copyToNextWeek()}>
              Copier sur la semaine suivante
            </button>
          )}
          {message !== null && (
            <p className="field__hint" role="status">
              {message}
            </p>
          )}
        </div>

        <div className="split__side">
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

function WeekRowContent({
  day,
  rest,
  contractMinutes,
  authorName,
}: {
  day: PlanningDay;
  rest: boolean;
  contractMinutes: number | null;
  authorName: string | undefined;
}) {
  const [main, sub] =
    day.status === 'shift'
      ? [`${formatTimeOfDay(day.shift.start)} – ${formatTimeOfDay(day.shift.end)}`, `saisi par ${authorName ?? ''}`]
      : day.status === 'holiday'
        ? ['Férié', day.holidayName]
        : day.status === 'absence'
          ? [ABSENCE_LABELS[day.absence.kind], day.absence.reason ?? '']
          : rest && contractMinutes !== null
            ? ['Repos', `${formatDuration(contractMinutes)} du contrat déjà atteintes, jour payé quand même`]
            : ['Pas de garde prévue', ''];
  return (
    <span className="week-row__content">
      <span className={day.status === 'shift' ? 'week-row__main' : 'week-row__main week-row__main--muted'}>{main}</span>
      {sub && <span className="week-row__sub">{sub}</span>}
      {day.status === 'shift' && day.shift.note?.trim() && <span className="week-row__note">Note : {day.shift.note}</span>}
    </span>
  );
}
