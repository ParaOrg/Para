/*
 * Which point the public map's idle sheet offers routes near: the commuter's own place, or the
 * centre circle the map was moved to.
 */

/** The commuter's place, the circle's centre, or neither: nothing offered. */
type NearbyFrom = 'commuter' | 'circle' | null;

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
 * circle offers those where they look, location on or off; the locate button, bringing the camera
 * back, offers those near them again. With location off and the map never moved, nothing.
 */
export function nearbyFrom({ hasFix, isOnCommuter, hasMovedMap }: NearbyFromInputs): NearbyFrom {
  if (hasFix && isOnCommuter) return 'commuter';
  if (hasMovedMap) return 'circle';
  return hasFix ? 'commuter' : null;
}
