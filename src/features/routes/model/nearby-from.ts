import type { LngLat } from '@/shared/utils/geo';

/*
 * Which point the public map's idle sheet offers routes near: the commuter's own place, or the
 * middle of the map in sight once the map was moved. A route opened from them starts its walk there.
 */

/** The commuter's place, the middle of the map in sight, or neither: nothing offered. */
export type NearbyFrom = 'commuter' | 'middle' | null;

interface NearbyFromInputs {
  /** Location is on and a fix has come. */
  hasFix: boolean;
  /** The camera is on the commuter, following them (the locator's TrackedLocation or compass view). */
  isOnCommuter: boolean;
  /** The commuter has moved the map with a finger, a mouse or a wheel since the page opened. */
  hasMovedMap: boolean;
}

/**
 * The camera on the commuter offers routes near them. Once they have moved the map off them, the
 * middle of the map in sight offers those where they look, location on or off; the locate button,
 * bringing the camera back, offers those near them again. With location off and the map never
 * moved, nothing.
 */
export function nearbyFrom({ hasFix, isOnCommuter, hasMovedMap }: NearbyFromInputs): NearbyFrom {
  if (hasFix && isOnCommuter) return 'commuter';
  if (hasMovedMap) return 'middle';
  return hasFix ? 'commuter' : null;
}

/** The point the routes near are measured from, and whose it is. */
export interface NearbyPoint {
  from: NearbyFrom;
  at: LngLat | null;
}

/**
 * Where the routes near are measured from, and so where a route opened from them starts: `live`'s
 * point (nearbyFrom), the commuter's place or the middle in sight. The middle counts only once the
 * map has come to rest; till then the commuter's place holds, so the list does not change under
 * the finger, or with no fix, nothing.
 */
export function nearbyPoint(
  live: NearbyFrom,
  commuterAt: LngLat | null,
  middleAt: LngLat | null,
): NearbyPoint {
  const isBeforeRest = live === 'middle' && middleAt === null;
  const from = isBeforeRest && commuterAt ? 'commuter' : live;
  return { from, at: from === 'commuter' ? commuterAt : from === 'middle' ? middleAt : null };
}
