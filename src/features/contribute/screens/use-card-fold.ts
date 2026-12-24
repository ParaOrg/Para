import { useEffect, useRef, type RefObject } from 'react';

interface CardFold {
  grabberRef: RefObject<HTMLButtonElement | null>;
  openButtonRef: RefObject<HTMLButtonElement | null>;
}

/**
 * Keeps focus as the recording card folds and comes back: the control pressed goes with the card
 * it was on, so focus passes to the one that undoes it. Only when it was lost with it; folded by a
 * finger's pull, or on a screen just opened, focus stays where it is.
 */
export function useCardFold(isFolded: boolean): CardFold {
  const grabberRef = useRef<HTMLButtonElement>(null);
  const openButtonRef = useRef<HTMLButtonElement>(null);
  const wasFolded = useRef(isFolded);
  useEffect(() => {
    if (wasFolded.current === isFolded) return;
    wasFolded.current = isFolded;
    if (document.activeElement && document.activeElement !== document.body) return;
    (isFolded ? openButtonRef : grabberRef).current?.focus();
  }, [isFolded]);
  return { grabberRef, openButtonRef };
}
