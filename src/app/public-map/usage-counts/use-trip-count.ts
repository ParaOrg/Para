import { useEffect, useRef, useState } from 'react';

import { createTripTally } from './trip-tally';
import { countTrip, countTripShort, onLeave } from './usage-counts';

interface OpenTrip {
  id: string;
  routeId: string;
}

/** The trips a place's card was opened over (useLeftTrips), the last one next to come back. */
type TripsBehind = readonly { id: string }[];

/**
 * Counts the trips looked up (usage-counts.ts). A route turned round (Vice Versa) is the same trip,
 * and one that comes back from behind a place's card is not opened again. Returns what the trip's
 * card calls once its body is drawn.
 */
export function useTripCount(trip: OpenTrip | null, behind: TripsBehind): () => void {
  const [tally] = useState(() =>
    createTripTally({ onLookedUp: countTrip, onShort: countTripShort }),
  );
  const id = trip?.id ?? null;
  const routeId = trip?.routeId ?? null;
  const last = useRef<{ id: string | null; routeId: string | null; behind: TripsBehind }>({
    id: null,
    routeId: null,
    behind: [],
  });
  useEffect(() => {
    const was = last.current;
    last.current = { id, routeId, behind };
    if (id === was.id) return;
    const isBack = behind.length < was.behind.length && was.behind.at(-1)?.id === id;
    if (id === null) tally.close();
    else if (routeId !== was.routeId && !isBack) tally.open();
  }, [id, routeId, behind, tally]);
  useEffect(
    () =>
      onLeave((isClosing) => {
        if (isClosing) tally.close();
      }),
    [tally],
  );
  return tally.drawn;
}
