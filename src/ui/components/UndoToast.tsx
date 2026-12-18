import { useEffect, useState } from 'react';
import type { UndoableChange } from '../../application/services/ChangeHistory';
import { useHousehold } from '../useHousehold';
import { useUseCases } from '../useUseCases';

const VISIBLE_MS = 10_000;

/** « Horaires modifiés · Annuler » pendant 10 secondes après chaque modification faite ici. */
export function UndoToast() {
  const { history } = useUseCases();
  const { me, refresh } = useHousehold();
  const [change, setChange] = useState<UndoableChange | null>(() => history.peek());
  const [busy, setBusy] = useState(false);

  useEffect(() => history.subscribe(setChange), [history]);

  useEffect(() => {
    if (change === null) return;
    const timer = window.setTimeout(() => setChange(null), VISIBLE_MS);
    return () => window.clearTimeout(timer);
  }, [change]);

  if (change === null || change.authorId !== me.id) return null;

  const undo = async () => {
    setBusy(true);
    try {
      await history.undoLast();
      refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="undo-toast" role="status">
      <span>{change.label}</span>
      <button type="button" className="undo-toast__action" disabled={busy} onClick={() => void undo()}>
        Annuler
      </button>
    </div>
  );
}
