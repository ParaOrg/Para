import { useRef, type PointerEvent } from 'react';

/** How far a finger draws a card or a sheet down before letting go puts it away. */
const PULL_PX = 16;

/** The handlers of a grabber: a short pull down on it, let go, calls `onPull`. */
export function usePullDown(onPull: () => void) {
  const pressedAt = useRef<number | null>(null);
  return {
    onPointerDown: (event: PointerEvent) => {
      pressedAt.current = event.clientY;
      // The pull ends off the grabber: its end still comes here.
      event.currentTarget.setPointerCapture(event.pointerId);
    },
    onPointerUp: (event: PointerEvent) => {
      const from = pressedAt.current;
      pressedAt.current = null;
      if (from !== null && event.clientY - from > PULL_PX) onPull();
    },
    onPointerCancel: () => {
      pressedAt.current = null;
    },
  };
}
