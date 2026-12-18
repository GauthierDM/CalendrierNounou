import { useState } from 'react';
import { startOfIsoWeek, type IsoDate } from '../../domain/time/IsoDate';
import { todayIso } from '../dates';
import { MonthView } from './MonthView';
import { RulesScreen } from './RulesScreen';
import { WeekView } from './WeekView';

type Mode = 'month' | 'week';

/** Onglet Planning : bascule Mois / Semaine en gardant la date affichée. */
export function PlanningScreen() {
  const [mode, setMode] = useState<Mode>('month');
  const [anchor, setAnchor] = useState<IsoDate>(() => todayIso());
  const [showRules, setShowRules] = useState(false);

  const toggle = (
    <div className="segmented" role="tablist" aria-label="Affichage">
      <button type="button" role="tab" aria-selected={mode === 'month'} onClick={() => setMode('month')}>
        Mois
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={mode === 'week'}
        onClick={() => {
          setAnchor((a) => startOfIsoWeek(a));
          setMode('week');
        }}
      >
        Semaine
      </button>
    </div>
  );

  if (showRules) return <RulesScreen onClose={() => setShowRules(false)} />;
  const openRules = () => setShowRules(true);
  return mode === 'month' ? (
    <MonthView anchor={anchor} onAnchorChange={setAnchor} toggle={toggle} onShowRules={openRules} />
  ) : (
    <WeekView anchor={anchor} onAnchorChange={setAnchor} toggle={toggle} onShowRules={openRules} />
  );
}
