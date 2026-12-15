import { useCallback, useRef, useState } from 'react';

import { NEARER_BY_M, compassWay } from '@/features/routes/model/compass-way';
import type { WayRule } from '@/features/routes/model/departures';
import type { HeldWay } from '@/features/routes/model/held-way';
import { haversine, type LngLat } from '@/shared/utils/geo';

/** The public map's held way round, where it hears the commuter's place, and when it is at rest. */
interface NearerWay extends HeldWay {
  /** Each place the locator tells (CommuterLocation's onWhere). */
  locate: (at: LngLat | null) => void;
  /**
   * Called while the page renders, once it knows whether any card is open: at rest, the held place
   * catches up with the commuter, as React adjusts state from props during a render. It catches up
   * with the last NEARER_BY_M step told, not each fix, so at rest the map may go by a place up to
   * 500 m behind, and just after a trip closes up to about 1 km: never enough to matter, as the
   * rule itself needs an end 500 m nearer.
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
  // Each fix, exactly, for a new list; and in state only each NEARER_BY_M step, for `settle`, so a
  // fix renders the page only when it could turn a route (CommuterLocation's are 50 m apart).
  const latest = useRef<LngLat | null>(null);
  const [place, setPlace] = useState<LngLat | null>(null);
  const [held, setHeld] = useState<Held>(() => heldAt(null));
  const locate = useCallback((at: LngLat | null) => {
    latest.current = at;
    setPlace((last) => (hasMoved(last, at) ? at : last));
  }, []);
  // The same function until the held place changes: the map's tap is bound with it (useRouteTaps).
  const startList = useCallback(() => {
    if (!hasMoved(held.at, latest.current)) return held.way;
    const next = heldAt(latest.current);
    setHeld(next);
    return next.way;
  }, [held]);
  const settle = (isIdle: boolean) => {
    if (isIdle && hasMoved(held.at, place)) setHeld(heldAt(place));
  };
  return { way: held.way, startList, locate, settle };
}
