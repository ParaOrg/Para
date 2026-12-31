import { useState } from 'react';

import type { HotspotLink, HotspotRow } from '@/features/routes/model/hotspots';
import { isDrawn, type DirectionRow } from '@/features/routes/model/routes';

/** A route that is a draft only, open in the route line detail from its draft (useOpenDraft). */
export interface DraftTrip {
  direction: DirectionRow;
  /** The directions of the routes that are drafts only: the detail's tabs and destinations. */
  directions: readonly DirectionRow[];
  /** Their stops, which only their drafts know. */
  links: readonly HotspotLink[];
  /** The places that are drafts only: a drafted route can stop at one. */
  hotspots: readonly HotspotRow[];
  /** Another of them in this one's place. */
  show: (direction: DirectionRow) => void;
  close: () => void;
}

interface UseDraftTripOptions {
  /** The routes and places that are drafts only (useDraftOnly). */
  draftOnly: Pick<DraftTrip, 'directions' | 'links' | 'hotspots'> & { isReading: boolean };
  /** An approved route's or a hotspot's card is open (useCardStack). */
  isCardOpen: boolean;
  isDrawing: boolean;
}

/**
 * Which draft-only route's detail is open, by its direction: `trip` to show, `open` to set one.
 * A card opened over it takes its place for good, so closing that card leaves the map, not this
 * draft; so does a drawing, which hides it with no Escape or tap to have closed it meanwhile. A way
 * opened as its line is saved shows once the drafts, read again, have that line, or not at all.
 */
export function useDraftTrip({ draftOnly, isCardOpen, isDrawing }: UseDraftTripOptions) {
  const [tripId, setTripId] = useState<string | null>(null);
  const [wasCardOpen, setWasCardOpen] = useState(isCardOpen);
  if (isCardOpen !== wasCardOpen) {
    setWasCardOpen(isCardOpen);
    if (isCardOpen) setTripId(null);
  }
  const direction = draftOnly.directions.find((v) => v.id === tripId && isDrawn(v));
  const isLost = !direction && !draftOnly.isReading;
  if (tripId !== null && (isDrawing || isLost)) setTripId(null);
  const trip: DraftTrip | null = direction
    ? {
        direction,
        ...draftOnly,
        show: (v) => setTripId(v.id),
        close: () => setTripId(null),
      }
    : null;
  return { trip, open: setTripId };
}
