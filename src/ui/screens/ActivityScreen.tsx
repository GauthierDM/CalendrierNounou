import { useEffect } from 'react';
import type { PlanningChange, PlanningNotification } from '../../domain/model/PlanningNotification';
import { ScreenHeader } from '../components/ScreenHeader';
import { formatDayMonth, formatLongDate } from '../dates';
import { memberStyle } from '../memberStyle';
import { useAsync } from '../useAsync';
import { useHousehold } from '../useHousehold';
import { useUseCases } from '../useUseCases';

function describeChange(change: PlanningChange): string {
  switch (change.kind) {
    case 'shiftSaved':
      return `${change.isUpdate ? 'a modifié' : 'a ajouté'} les horaires du ${formatLongDate(change.date).toLowerCase()}`;
    case 'weekCopied':
      return `a copié la semaine du ${formatDayMonth(change.fromMonday)} (${change.count} journée${change.count > 1 ? 's' : ''})`;
    case 'absenceDeclared':
      return change.from === change.to
        ? `a déclaré une absence le ${formatDayMonth(change.from)}`
        : `a déclaré une absence du ${formatDayMonth(change.from)} au ${formatDayMonth(change.to)}`;
    case 'absenceCancelled':
      return `a annulé l'absence du ${formatDayMonth(change.from)}`;
  }
}

const timeFormat = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** Onglet Activité : les changements faits par l'autre parent. L'ouverture marque tout comme lu. */
export function ActivityScreen({ onRead }: { onRead: () => void }) {
  const { listNotifications, markNotificationsRead } = useUseCases();
  const { me, memberById } = useHousehold();
  const { data: notifications } = useAsync(() => listNotifications.execute(me.id), [listNotifications, me.id]);

  useEffect(() => {
    void markNotificationsRead.execute(me.id).then(onRead);
  }, [markNotificationsRead, me.id, onRead]);

  return (
    <div className="screen">
      <ScreenHeader kicker="Activité" title="Changements récents" />
      <main className="screen__body">
        {me.role !== 'parent' && <p className="empty-state">Les notifications de changement sont réservées aux parents.</p>}
        {me.role === 'parent' && notifications?.length === 0 && (
          <p className="empty-state">Rien de neuf : personne d'autre n'a modifié le planning.</p>
        )}
        <ul className="card-list">
          {notifications?.map((n: PlanningNotification) => {
            const author = memberById(n.authorId);
            return (
              <li key={n.id} className={n.read ? 'card card--row' : 'card card--row card--unread'} style={memberStyle(author?.color)}>
                <span className="avatar" aria-hidden="true">
                  {author?.firstName.charAt(0).toUpperCase() ?? '?'}
                </span>
                <span className="card__content">
                  <span className="card__line">
                    <strong>{author?.firstName ?? 'Quelqu’un'}</strong> {describeChange(n.change)}
                  </span>
                  <span className="card__meta">
                    {timeFormat.format(new Date(n.createdAt))}
                    {n.read ? '' : ' · nouveau'}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      </main>
    </div>
  );
}
