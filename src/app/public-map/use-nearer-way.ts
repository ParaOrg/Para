import { useCallback, useRef, useState } from 'react';

import { compassWay } from '@/features/routes/model/compass-way';
import type { WayRule } from '@/features/routes/model/departures';
import type { HeldWay } from '@/features/routes/model/held-way';
import type { LngLat } from '@/shared/utils/geo';

/** The public map's held way round, and where it hears the commuter's place. */
interface NearerWay extends HeldWay {
  locate: (at: LngLat | null) => void;
}

/**
 * The public map's way round for its route list (compass-way.ts), held per list: `locate` keeps
 * the latest place the locator tells, and only a new list (`startList`) takes it, so a fix never
 * turns an open list's cards. Here, with the page, so the rule loads with the public page alone and
 * not with the code it shares with the studio.
 */
export function useNearerWay(): NearerWay {
  const place = useRef<LngLat | null>(null);
  const [way, setWay] = useState<WayRule>(() => compassWay(null));
  const locate = useCallback((at: LngLat | null) => {
    place.current = at;
  }, []);
  const startList = useCallback(() => {
    const rule = compassWay(place.current);
    setWay(() => rule);
    return rule;
  }, []);
  return { way, startList, locate };
}
