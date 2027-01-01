import { afterVisible } from './after-visible';

/** How long a trip is on the screen before it is one looked up (.scratch/kpi/spec.md, KPI 1). */
export const LOOKED_UP_MS = 2000;

interface TripTallyEvents {
  onLookedUp: () => void;
  onShort: () => void;
}

export interface TripTally {
  /** A trip opens, in the place of any other. */
  open: () => void;
  /** The body of the trip's card is drawn: it may say so just before the trip is said to open. */
  drawn: () => void;
  /** No trip is open any more. */
  close: () => void;
  /** The page is closed: the trip ends, its card kept, as the browser may bring the page back. */
  leave: () => void;
}

/**
 * Tells a trip looked up from one closed early: 2 seconds from when its card was drawn, the page in
 * sight. It knows that a trip is open, never which.
 */
export function createTripTally({ onLookedUp, onShort }: TripTallyEvents): TripTally {
  let isOpen = false;
  let isDrawn = false;
  let callOff: (() => void) | null = null;

  const end = () => {
    callOff?.();
    callOff = null;
    if (isOpen) onShort();
    isOpen = false;
  };
  const begin = () => {
    if (!isOpen || !isDrawn || callOff) return;
    callOff = afterVisible(LOOKED_UP_MS, () => {
      callOff = null;
      isOpen = false;
      onLookedUp();
    });
  };
  return {
    open: () => {
      // One trip opened from another keeps the card, which is drawn already.
      end();
      isOpen = true;
      begin();
    },
    drawn: () => {
      isDrawn = true;
      begin();
    },
    close: () => {
      end();
      isDrawn = false;
    },
    leave: end,
  };
}
