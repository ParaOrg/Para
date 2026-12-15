import { useCallback, useMemo, useRef, useState } from 'react';

import type { LngLat } from '@/shared/utils/geo';

import { HEAD_FIRST, type WayRule } from '../model/departures';

/** A page's rule for a list's way round, from where the commuter was as it was built. */
export type WayFrom = (near: LngLat | null) => WayRule;

/**
 * Which way round the route list shows its routes: `back` turns every route at once (Vice Versa,
 * the owner's call), and `way` is the rule for each route's default way, made by `wayFrom` from
 * where the commuter was as the list was built (the public map's compassWay); without one, head
 * first (the studio's). `locate` only keeps each place the locator tells: an open list holds its
 * rule, so no fix turns a card under the finger. `startList` takes the latest place for a new list
 * and gives its rule; `wayNow` gives the rule from the latest, for a tap that opens one route.
 */
export function useListWay(wayFrom?: WayFrom) {
  const [back, setBack] = useState(false);
  const place = useRef<LngLat | null>(null);
  const [near, setNear] = useState<LngLat | null>(null);
  const locate = useCallback((at: LngLat | null) => {
    place.current = at;
  }, []);
  const ruleAt = useCallback(
    (at: LngLat | null) => (wayFrom ? wayFrom(at) : HEAD_FIRST),
    [wayFrom],
  );
  const way = useMemo(() => ruleAt(near), [ruleAt, near]);
  const startList = useCallback(() => {
    setNear(place.current);
    return ruleAt(place.current);
  }, [ruleAt]);
  const wayNow = useCallback(() => ruleAt(place.current), [ruleAt]);
  return { back, setBack, way, locate, startList, wayNow };
}
