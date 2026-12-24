import { useCallback, useState, type RefObject } from 'react';

/**
 * Whether a press holds the drawing (draw-context.ts, grab): while it does, a drag or a box keeps
 * indices into the drawing as it is, so Undo and Redo do nothing. The ref is what the gestures
 * read; the state is for the toolbar's Undo and Redo to rest.
 */
export function useHolding(holdingRef: RefObject<boolean>) {
  const [isHolding, setIsHolding] = useState(false);
  const hold = useCallback(
    (isHeld: boolean) => {
      holdingRef.current = isHeld;
      setIsHolding(isHeld);
    },
    [holdingRef],
  );
  return { isHolding, hold };
}
