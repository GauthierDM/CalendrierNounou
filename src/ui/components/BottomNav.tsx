export type Tab = 'planning' | 'absences' | 'activity' | 'account';

const TABS: readonly { id: Tab; label: string; path: string }[] = [
  { id: 'planning', label: 'Planning', path: 'M3 6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM16 2v4M8 2v4M3 10h18' },
  { id: 'absences', label: 'Absences', path: 'M3 12h4l3-8 4 16 3-8h4' },
  { id: 'activity', label: 'Activité', path: 'M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0' },
  { id: 'account', label: 'Compte', path: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 4-6 8-6s8 2 8 6' },
];

interface BottomNavProps {
  readonly current: Tab;
  readonly onChange: (tab: Tab) => void;
  readonly unread: number;
}

/** Barre d'onglets en bas sur téléphone, colonne latérale sur grand écran (cf. styles.css). */
export function BottomNav({ current, onChange, unread }: BottomNavProps) {
  return (
    <nav className="bottom-nav" aria-label="Navigation principale">
      <span className="bottom-nav__brand">Planning de garde</span>
      {TABS.map((t) => (
        <button key={t.id} type="button" className="bottom-nav__item" aria-current={current === t.id ? 'page' : undefined} onClick={() => onChange(t.id)}>
          <span className="bottom-nav__icon">
            <svg width="1.375rem" height="1.375rem" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d={t.path} />
            </svg>
            {t.id === 'activity' && unread > 0 && <span className="badge" aria-label={`${unread} non lue${unread > 1 ? 's' : ''}`}>{unread > 9 ? '9+' : unread}</span>}
          </span>
          {t.label}
        </button>
      ))}
    </nav>
  );
}
