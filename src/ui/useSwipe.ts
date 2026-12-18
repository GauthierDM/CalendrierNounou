import { useRef, type TouchEvent } from 'react';

/** Glisser horizontal sur mobile : gauche = suivant, droite = précédent. Le défilement vertical reste libre. */
export function useSwipe(onPrevious: () => void, onNext: () => void) {
  const start = useRef<{ x: number; y: number } | null>(null);

  return {
    onTouchStart: (event: TouchEvent) => {
      const touch = event.touches[0];
      start.current = touch === undefined ? null : { x: touch.clientX, y: touch.clientY };
    },
    onTouchEnd: (event: TouchEvent) => {
      const origin = start.current;
      const touch = event.changedTouches[0];
      start.current = null;
      if (origin === null || touch === undefined) return;
      const dx = touch.clientX - origin.x;
      const dy = touch.clientY - origin.y;
      // Seuil : 4 rem, et un geste nettement plus horizontal que vertical.
      const threshold = 4 * parseFloat(getComputedStyle(document.documentElement).fontSize);
      if (Math.abs(dx) < threshold || Math.abs(dx) < Math.abs(dy) * 1.5) return;
      if (dx < 0) onNext();
      else onPrevious();
    },
  };
}
