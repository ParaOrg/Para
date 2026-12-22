import { useEffect, useState } from 'react';

import type { MapLoadState } from '@/features/routes/map/map-load-state';

import { watchCreditsLine, type MovingMap } from './credits-line';

export interface CreditsLineFacts {
  map: MovingMap | null;
  /** Where the map's opening stands: the map is in sight once its loader goes. */
  mapLoad: MapLoadState;
  /** The map's 'load' is in: from then the layers button, the way to the credits, works. */
  isMapLoaded: boolean;
  /** A page or a dialog lies over the map: the line's time waits, and starts afresh after it. */
  isCovered: boolean;
  /** A route list, a hotspot's card or a trip is up: its own controls take the line's place. */
  isCardOpen: boolean;
}

/** The loader's states with the map drawn under it (MapLoadState). */
const IN_SIGHT: readonly MapLoadState[] = ['drawn', 'drawn-slow', 'loaded'];

/**
 * Whether the credits' line shows: from the map's first sight, for its time (watchCreditsLine) or
 * until a card opens, then never again on this visit. None of these ends it before the map's
 * 'load': until then the layers button is off, and the line is the only credit in reach.
 */
export function useCreditsLine(facts: CreditsLineFacts): boolean {
  const { map, mapLoad, isMapLoaded, isCovered, isCardOpen } = facts;
  const [isOver, setIsOver] = useState(false);
  if (isMapLoaded && isCardOpen && !isOver) setIsOver(true);
  const isCounting = isMapLoaded && !isCovered && !isOver;
  useEffect(() => {
    if (!map || !isCounting) return;
    return watchCreditsLine(() => setIsOver(true), { map, page: document });
  }, [map, isCounting]);
  return IN_SIGHT.includes(mapLoad) && !isOver && !isCardOpen;
}
