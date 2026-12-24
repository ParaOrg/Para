import { useCallback, useState } from 'react';

import type { GoHereWay } from '@/features/routes/cards/go-here-steps';
import type { StreetWalk } from '@/features/routes/geo/street-walk';
import type { GoHereWalk, StreetWalks } from '@/features/routes/map/go-here-walk-layers';

/** None found: one object, so the map is not given its straight walks again each render. */
const NONE: StreetWalks = {};

/**
 * The walks of `way`, the Go here trip open, that the map found along the streets (GoHereWayMap):
 * held here for the trip's card to say them as they are drawn, and kept while that trip is open.
 */
export function useStreetWalksOf(way: GoHereWay | null) {
  const [held, setHeld] = useState<{ way: GoHereWay; walks: StreetWalks } | null>(null);
  const onStreetWalk = useCallback(
    (foundFor: GoHereWay, walk: GoHereWalk, found: StreetWalk) =>
      setHeld((before) => ({
        way: foundFor,
        walks: { ...(before?.way === foundFor ? before.walks : NONE), [walk]: found },
      })),
    [],
  );
  return { streetWalks: held && held.way === way ? held.walks : NONE, onStreetWalk };
}
