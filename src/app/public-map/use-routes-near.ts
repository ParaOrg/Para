import { useState, type RefObject } from 'react';

import type { CommuterLocationHandle } from '@/features/locator';
import { isGhostOut as isOut, isHomingNow } from '@/features/routes/model/ghost-out';
import { hasMovedMapNow, nearbyFrom, nearbyPoint } from '@/features/routes/model/nearby-from';
import { hasMovedEnough } from '@/features/routes/model/routes-nearby';
import type { LngLat } from '@/shared/utils/geo';

/**
 * The ghost is out of the commuter's dot, with no card up (ghost-out.ts): drawn at the middle
 * (MiddleInSight) while the commuter's dot lies dead (CommuterLocation's isInUse). One rule, so
 * the two never disagree, and the dot comes alive only once the ghost is home.
 */
export const isGhostOut = (near: RoutesNear, cards: { open: boolean }): boolean =>
  isOut({ isFromMiddle: near.isFromMiddle, isHoming: near.isHoming, isCardOpen: cards.open });

export interface RoutesNear {
  /** Offered round the middle of the map in sight: the map was moved off them (nearbyFrom). */
  isFromMiddle: boolean;
  /** The routes offered now were found round the middle, not the commuter: the first pan's rest on. */
  isListedFromMiddle: boolean;
  /** The point routes are offered near (nearbyPoint), where one opened starts; null until one. */
  at: LngLat | null;
  /** That point is the commuter's own place, not the middle in sight. */
  isAtCommuter: boolean;
  /** Where the commuter's dot stands now, the fix it is drawn on: the ghost's flights' end. */
  dotAt: () => LngLat | null;
  /** The routes near came back to the commuter, and the ghost is flying home to the dot. */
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
 * then. Back on the commuter, the middle and the pan are let go, and the ghost flies home
 * (isHomingNow), to the dot the locator draws (`locator`'s fixAt, read as it flies); the camera
 * leaving them after that, with no hand on the map, leaves the routes near theirs.
 */
export function useRoutesNear(locator: RefObject<CommuterLocationHandle | null>): RoutesNear {
  const [commuterAt, setCommuterAt] = useState<LngLat | null>(null);
  const [isOnCommuter, setIsOnCommuter] = useState(false);
  const [hasMovedMap, setHasMovedMap] = useState(false);
  const [middleAt, setMiddleAt] = useState<LngLat | null>(null);
  // Coming onto the commuter with a fix ends the last pan (hasMovedMapNow): seen as the page renders.
  const isOnFix = isOnCommuter && commuterAt !== null;
  const [wasOnFix, setWasOnFix] = useState(isOnFix);
  if (wasOnFix !== isOnFix) {
    setWasOnFix(isOnFix);
    setHasMovedMap(hasMovedMapNow({ wasOnCommuter: wasOnFix, isOnCommuter: isOnFix, hasMovedMap }));
  }
  const live = nearbyFrom({ hasFix: commuterAt !== null, isOnCommuter, hasMovedMap });
  const point = nearbyPoint(live, commuterAt, middleAt);
  const isFromMiddle = live === 'middle';
  // The routes near's last source, kept to see them come back: set as the page renders, not after.
  const [wasFromMiddle, setWasFromMiddle] = useState(isFromMiddle);
  const [isHoming, setIsHoming] = useState(false);
  if (wasFromMiddle !== isFromMiddle) {
    setWasFromMiddle(isFromMiddle);
    setIsHoming(isHomingNow({ wasFromMiddle, isFromMiddle, isHoming }));
  }

  const handleSettle = (at: LngLat) =>
    setMiddleAt((last) => (hasMovedEnough(last, at) ? at : last));

  const handleFollowing = (isOn: boolean) => {
    setIsOnCommuter(isOn);
    if (isOn) setMiddleAt(null);
  };

  return {
    isFromMiddle,
    isListedFromMiddle: point.from === 'middle',
    at: point.at,
    isAtCommuter: point.from === 'commuter',
    dotAt: () => locator.current?.fixAt() ?? null,
    isHoming,
    handleHome: () => setIsHoming(false),
    locate: setCommuterAt,
    handleFollowing,
    handleMoved: () => setHasMovedMap(true),
    handleSettle,
  };
}
