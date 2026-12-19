import { useState } from 'react';

import { nearbyFrom } from '@/features/routes/model/nearby-from';
import { hasMovedEnough } from '@/features/routes/model/routes-nearby';
import type { LngLat } from '@/shared/utils/geo';

/**
 * The ghost is out of the commuter's dot, with no card up: the page works from the middle in
 * sight, or the ghost is still flying home. Drawn at the middle (MiddleInSight) while the
 * commuter's dot lies dead (CommuterLocation's isInUse): one rule, so the two never disagree, and
 * the dot comes alive only once the ghost is home.
 */
export const isGhostOut = (near: RoutesNear, cards: { open: boolean }): boolean =>
  (near.isFromMiddle || near.isHoming) && !cards.open;

export interface RoutesNear {
  /** Offered round the middle of the map in sight: the map was moved off them (nearbyFrom). */
  isFromMiddle: boolean;
  /** The routes offered now were found round the middle, not the commuter: the first pan's rest on. */
  isListedFromMiddle: boolean;
  /** The point routes are offered near; null until there is one. */
  at: LngLat | null;
  /** The commuter's place as last told: where the ghost flies from and home to. */
  commuterAt: LngLat | null;
  /** The locate button brought the routes near back, and the ghost is flying home to the dot. */
  isHoming: boolean;
  /** The ghost is home (MiddleInSight's onHome). */
  handleHome: () => void;
  /** The commuter's place as CommuterLocation tells it: the first fix, then each 50 m. */
  locate: (at: LngLat | null) => void;
  /** Whether the camera is on the commuter (CommuterLocation's onFollowingChange). */
  handleFollowing: (isOnCommuter: boolean) => void;
  /** The commuter moved the map (MiddleInSight's onMoved). */
  handleMoved: () => void;
  /** The map at rest (MiddleInSight's onSettle): kept only once it moved 50 m (hasMovedEnough). */
  handleSettle: (at: LngLat) => void;
}

/**
 * Which point the public map's idle sheet offers routes near: the commuter's own place, or the
 * middle of the map in sight once they have moved the map, at any zoom, kept in memory on the
 * phone alone (ADR 0004). Each piece changes only when the routes could: the commuter's place
 * each 50 m, the middle once it moved 50 m, so a fix, a small nudge or a zoom about the same
 * middle does not render the page. The first pan off the commuter keeps their routes till the map
 * rests, so the sheet does not change under the finger; a later pan keeps the last middle's till
 * then. Back on the commuter, the middle is let go.
 */
export function useRoutesNear(): RoutesNear {
  const [commuterAt, setCommuterAt] = useState<LngLat | null>(null);
  const [isOnCommuter, setIsOnCommuter] = useState(false);
  const [hasMovedMap, setHasMovedMap] = useState(false);
  const [middleAt, setMiddleAt] = useState<LngLat | null>(null);
  const [isHoming, setIsHoming] = useState(false);
  const live = nearbyFrom({ hasFix: commuterAt !== null, isOnCommuter, hasMovedMap });
  const isBeforeRest = live === 'middle' && middleAt === null;
  const from = isBeforeRest && commuterAt ? 'commuter' : live;

  const handleSettle = (at: LngLat) =>
    setMiddleAt((last) => (hasMovedEnough(last, at) ? at : last));

  const handleFollowing = (isOn: boolean) => {
    setIsOnCommuter(isOn);
    if (isOn) setMiddleAt(null);
    if (isOn && live === 'middle') setIsHoming(true);
  };

  return {
    isFromMiddle: live === 'middle',
    isListedFromMiddle: from === 'middle',
    at: from === 'commuter' ? commuterAt : from === 'middle' ? middleAt : null,
    commuterAt,
    isHoming,
    handleHome: () => setIsHoming(false),
    locate: setCommuterAt,
    handleFollowing,
    handleMoved: () => setHasMovedMap(true),
    handleSettle,
  };
}
