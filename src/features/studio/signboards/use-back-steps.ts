import { useEffect, useRef } from 'react';

/**
 * The browser's Back takes one step back in what stands over a route's card, not the card itself.
 * The card keeps a history entry of its own while it is open (useBackCloses): a Back off it is
 * taken here first, and the entry put back for the card.
 */
export function useBackSteps(isOpen: boolean, onBack: () => void): void {
  const latest = useRef(onBack);
  useEffect(() => {
    latest.current = onBack;
  });
  useEffect(() => {
    if (!isOpen) return;
    const cardEntry: unknown = window.history.state;
    const handlePop = (event: PopStateEvent) => {
      event.stopImmediatePropagation();
      window.history.pushState(cardEntry, '');
      latest.current();
    };
    // Captured: heard before the card's own listener.
    window.addEventListener('popstate', handlePop, true);
    return () => window.removeEventListener('popstate', handlePop, true);
  }, [isOpen]);
}
