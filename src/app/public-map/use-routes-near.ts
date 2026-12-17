import { useState } from 'react';

import { nearbyFrom, type NearbyFrom } from '@/features/routes/model/nearby-from';
import { NEARBY_MIN_ZOOM, hasMovedEnough } from '@/features/routes/model/routes-nearby';
import type { LngLat } from '@/shared/utils/geo';

/** Where the centre circle last came to rest, and whether the map was then too far out. */
interface Circle {
  at: LngLat | null;
  isFar: boolean;
}

export interface RoutesNear {
  /** Listed near the commuter, around the circle, or nothing (nearbyFrom). */
  from: NearbyFrom;
  /** The point listed from; null until there is one. */
  at: LngLat | null;
  /** Around the circle, with the map further out than NEARBY_MIN_ZOOM: the sheet asks to zoom in. */
  isFar: boolean;
  /** The commuter's place as CommuterLocation tells it: the first fix, then each 50 m. */
  locate: (at: LngLat | null) => void;
  /** Whether the camera is on the commuter (CommuterLocation's onFollowingChange). */
  handleFollowing: (isOnCommuter: boolean) => void;
  /** The commuter moved the map (NearbyCircle's onMoved). */
  handleMoved: () => void;
  /** The circle at rest (NearbyCircle's onSettle): kept only once it moved NEARBY_MOVE_M. */
  handleSettle: (at: LngLat, zoom: number) => void;
}

/**
 * The public map's "Near you" and "Around here": which point the idle sheet lists routes near, kept
 * in memory on the phone alone (ADR 0004). Each piece changes only when the routes could: the
 * commuter's place each 50 m, the circle's centre once it moved 50 m or crossed NEARBY_MIN_ZOOM,
 * so a fix or a small nudge of the map does not render the page.
 */
export function useRoutesNear(): RoutesNear {
  const [commuterAt, setCommuterAt] = useState<LngLat | null>(null);
  const [isOnCommuter, setIsOnCommuter] = useState(false);
  const [hasMovedMap, setHasMovedMap] = useState(false);
  const [circle, setCircle] = useState<Circle>({ at: null, isFar: false });
  const from = nearbyFrom({ hasFix: commuterAt !== null, isOnCommuter, hasMovedMap });

  const handleSettle = (at: LngLat, zoom: number) =>
    setCircle((last) => {
      const isFar = zoom < NEARBY_MIN_ZOOM;
      const next = hasMovedEnough(last.at, at) ? at : last.at;
      return next === last.at && isFar === last.isFar ? last : { at: next, isFar };
    });

  return {
    from,
    at: from === 'commuter' ? commuterAt : from === 'circle' ? circle.at : null,
    isFar: from === 'circle' && circle.isFar,
    locate: setCommuterAt,
    handleFollowing: setIsOnCommuter,
    handleMoved: () => setHasMovedMap(true),
    handleSettle,
  };
}
