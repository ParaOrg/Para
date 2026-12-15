import { useCallback, useRef, useState } from 'react';

import { NEARER_BY_M, compassWay } from '@/features/routes/model/compass-way';
import type { WayRule } from '@/features/routes/model/departures';
import type { HeldWay } from '@/features/routes/model/held-way';
import { haversine, type LngLat } from '@/shared/utils/geo';

/** The public map's held way round, and where it hears the commuter's place. */
interface NearerWay extends HeldWay {
  /** Each place the locator tells; `isIdle`, nothing open on the map, lets it re-face the routes. */
  locate: (at: LngLat | null, isIdle: boolean) => void;
}

/** The place the rule was made from, and the rule. */
interface Held {
  at: LngLat | null;
  way: WayRule;
}

const heldAt = (at: LngLat | null): Held => ({ at, way: compassWay(at) });

/** Whether the commuter is far enough from the held place to take the new one: on or off, or moved NEARER_BY_M. */
function hasMoved(from: LngLat | null, to: LngLat | null): boolean {
  return from && to ? haversine(from, to) >= NEARER_BY_M : from !== to;
}

/**
 * The public map's way round for its route lists and its idle map (compass-way.ts), from one held
 * place: `locate` keeps the latest place the locator tells, and the held one is replaced only when
 * the commuter has moved NEARER_BY_M from it (or location went on or off), as a new list is built
 * (`startList`) or while the map is idle. So a fix never turns an open list's cards, a few steps
 * never turn the idle map, and the map and the cards always go by the same place. Here, with the
 * page, so the rule loads with the public page alone and not with the code it shares with the studio.
 */
export function useNearerWay(): NearerWay {
  const place = useRef<LngLat | null>(null);
  const [way, setWay] = useState<WayRule>(() => compassWay(null));
  const held = useRef<Held>({ at: null, way });
  const take = useCallback((at: LngLat | null) => {
    if (hasMoved(held.current.at, at)) {
      const next = heldAt(at);
      held.current = next;
      setWay(() => next.way);
    }
    return held.current.way;
  }, []);
  const locate = useCallback(
    (at: LngLat | null, isIdle: boolean) => {
      place.current = at;
      if (isIdle) take(at);
    },
    [take],
  );
  const startList = useCallback(() => take(place.current), [take]);
  return { way, startList, locate };
}
