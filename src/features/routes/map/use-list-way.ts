import { useCallback, useRef, useState } from 'react';

import type { LngLat } from '@/shared/utils/geo';

/**
 * Which way round the route list shows its routes, and from where: `back` turns every route at
 * once (Vice Versa, the owner's call); `near`, where the commuter was as the list was built,
 * decides each route's default way (compass-way.ts). It is held while the list is read, so a new
 * fix never turns a card under the finger: `locate` takes each place the locator tells (the public
 * map's; the studio tells none, and its lists go by the compass), a list built with none known
 * taking the first to come, and `startList` holds the latest for a new list, and gives it.
 */
export function useListWay() {
  const [back, setBack] = useState(false);
  const place = useRef<LngLat | null>(null);
  const [near, setNear] = useState<LngLat | null>(null);
  const locate = useCallback((at: LngLat | null) => {
    place.current = at;
    setNear((was) => was ?? at);
  }, []);
  const startList = useCallback(() => {
    setNear(place.current);
    return place.current;
  }, []);
  return { back, setBack, near, locate, startList };
}
