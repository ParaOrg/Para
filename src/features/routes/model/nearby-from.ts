/*
 * Which point the public map's idle sheet lists routes near: the commuter's own place ("Near
 * you") or the centre circle the map was moved to ("Around here"), and what the sheet says.
 */

/** The commuter's place, the circle's centre, or neither: nothing listed. */
export type NearbyFrom = 'commuter' | 'circle' | null;

export interface NearbyFromInputs {
  /** Location is on and a fix has come. */
  hasFix: boolean;
  /** The camera is on the commuter, following them (the locator's TrackedLocation or compass view). */
  isOnCommuter: boolean;
  /** The commuter has moved the map with a finger, a mouse or a wheel since the page opened. */
  hasMovedMap: boolean;
}

/**
 * The camera on the commuter lists near them. Once they have moved the map off them, the circle
 * lists where they look, location on or off; the locate button, bringing the camera back, lists
 * near them again. With location off and the map never moved, nothing is listed.
 */
export function nearbyFrom({ hasFix, isOnCommuter, hasMovedMap }: NearbyFromInputs): NearbyFrom {
  if (hasFix && isOnCommuter) return 'commuter';
  if (hasMovedMap) return 'circle';
  return hasFix ? 'commuter' : null;
}

/** The sheet's title for where it lists from. */
export function nearbyTitle(from: Exclude<NearbyFrom, null>): string {
  return from === 'commuter' ? 'Near you' : 'Around here';
}
