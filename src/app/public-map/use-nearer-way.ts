import { useCallback, useState } from 'react';

import { NEARER_BY_M, compassWay } from '@/features/routes/model/compass-way';
import type { WayRule } from '@/features/routes/model/departures';
import type { HeldWay } from '@/features/routes/model/held-way';
import { haversine, type LngLat } from '@/shared/utils/geo';

/** The public map's held way round, where it hears the commuter's place, and when it is at rest. */
interface NearerWay extends HeldWay {
  /** Each place the locator tells (CommuterLocation's onWhere). */
  locate: (at: LngLat | null) => void;
  /**
   * Called while the page renders, once it knows whether anything is open on the map: at rest, the
   * held place catches up with the commuter, as React adjusts state from props during a render.
   */
  settle: (isIdle: boolean) => void;
}

/** The place the rule was made from, and the rule. */
interface Held {
  at: LngLat | null;
  way: WayRule;
}

const heldAt = (at: LngLat | null): Held => ({ at, way: compassWay(at) });

/** Whether the held place gives way to `to`: location went on or off, or moved NEARER_BY_M. */
function hasMoved(from: LngLat | null, to: LngLat | null): boolean {
  return from && to ? haversine(from, to) >= NEARER_BY_M : from !== to;
}

/**
 * The public map's way round for its route lists and its idle map (compass-way.ts), from one held
 * place. The held place gives way to the commuter's latest only once they have moved NEARER_BY_M
 * from it (or location went on or off), and only as a new list is built (`startList`) or while
 * nothing is open on the map (`settle`), a fix then or the page coming to rest. So a fix never
 * turns an open list's cards, a few steps never turn the idle map, and the map and the cards
 * always go by the same place. Here, with the page, so the rule loads with the public page alone.
 */
export function useNearerWay(): NearerWay {
  const [place, setPlace] = useState<LngLat | null>(null);
  const [held, setHeld] = useState<Held>(() => heldAt(null));
  const startList = useCallback(() => {
    if (!hasMoved(held.at, place)) return held.way;
    const next = heldAt(place);
    setHeld(next);
    return next.way;
  }, [held, place]);
  const settle = (isIdle: boolean) => {
    if (isIdle && hasMoved(held.at, place)) setHeld(heldAt(place));
  };
  return { way: held.way, startList, locate: setPlace, settle };
}
