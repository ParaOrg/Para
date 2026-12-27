import { useEffect, useRef } from 'react';

/**
 * Back from a screen opened from another (History from Account's Your recordings), focus goes to
 * what opened it, found by `selector`: after the screen's own heading took it as it showed again,
 * since a parent's effects run after its children's. Call it from the page, above both screens.
 */
export function useReturnFocus(isAwayShown: boolean, isHomeShown: boolean, selector: string): void {
  const wasAwayRef = useRef(isAwayShown);
  useEffect(() => {
    const wasAway = wasAwayRef.current;
    wasAwayRef.current = isAwayShown;
    if (wasAway && !isAwayShown && isHomeShown) {
      document.querySelector<HTMLElement>(selector)?.focus();
    }
  }, [isAwayShown, isHomeShown, selector]);
}
