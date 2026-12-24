import { useEffect, useRef } from 'react';

interface BackStep {
  /** The history entry the card keeps while it is open, put back after each Back. */
  cardEntry: unknown;
  onBack: () => void;
}

/** What a Back steps back in: what was opened last, on top. */
const openSteps: BackStep[] = [];

function handlePop(event: PopStateEvent): void {
  const step = openSteps.at(-1);
  if (!step) return;
  event.stopImmediatePropagation();
  window.history.pushState(step.cardEntry, '');
  step.onBack();
}

// Listened for as the page loads, not from an effect: an event on the window itself is heard in the
// order its listeners were added, capturing or not, and the card's own must come after this one.
window.addEventListener('popstate', handlePop);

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
    const step: BackStep = {
      cardEntry: window.history.state,
      onBack: () => latest.current(),
    };
    openSteps.push(step);
    return () => {
      openSteps.splice(openSteps.indexOf(step), 1);
    };
  }, [isOpen]);
}
