/*
 * Which point the public map's idle sheet offers routes near: the commuter's own place, or the
 * middle of the map in sight once the map was moved.
 */

/** The commuter's place, the middle of the map in sight, or neither: nothing offered. */
type NearbyFrom = 'commuter' | 'centre' | null;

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
  if (hasMovedMap) return 'centre';
  return hasFix ? 'commuter' : null;
}
