import { useEffect, useRef, useState, type FocusEvent, type RefObject } from 'react';
import { flushSync } from 'react-dom';

interface SearchFoldInputs {
  fieldRef: RefObject<HTMLInputElement | null>;
  /** The magnifier the field folds into. */
  openerRef: RefObject<HTMLButtonElement | null>;
  /** The field folded away: its list closes, so it never hangs from the magnifier. */
  onFold: () => void;
}

/**
 * The Studio bar's search folded into its magnifier where the bar has too little room for the
 * field (StudioBarSearch): the magnifier, or "/", spreads the field across the bar with the caret
 * in it. Esc and a phone's back arrow fold it again, the focus back on the magnifier; so does a
 * press anywhere outside the search, or the focus going elsewhere, which leave the focus be.
 */
export function useSearchFold({ fieldRef, openerRef, onFold }: SearchFoldInputs) {
  const [isSpread, setIsSpread] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const foldAway = () => {
    setIsSpread(false);
    onFold();
  };

  useEffect(() => {
    if (!isSpread) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && rootRef.current?.contains(event.target)) return;
      setIsSpread(false);
      onFold();
    };
    // Captured: the map takes its own presses before they could bubble here.
    document.addEventListener('pointerdown', handlePointerDown, true);
    return () => document.removeEventListener('pointerdown', handlePointerDown, true);
  }, [isSpread, onFold]);

  return {
    rootRef,
    isSpread,
    /** The magnifier pressed: drawn at once, so the field shows before it takes the caret. */
    spread: () => {
      flushSync(() => setIsSpread(true));
      fieldRef.current?.focus();
    },
    /** Esc or the back arrow: the magnifier shows again before it takes the focus. */
    foldBack: () => {
      flushSync(() => setIsSpread(false));
      onFold();
      openerRef.current?.focus();
    },
    /**
     * The focus gone to something outside the search. A hidden part losing it (the magnifier as
     * the field spreads, the field as it folds) has nowhere it went: that is left to the press.
     */
    handleBlur: (event: FocusEvent<HTMLElement>) => {
      const next = event.relatedTarget;
      if (isSpread && next instanceof Node && !event.currentTarget.contains(next)) foldAway();
    },
  };
}
