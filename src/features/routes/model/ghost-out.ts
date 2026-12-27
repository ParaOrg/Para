/*
 * When the public map's middle in sight's ghost is out of the commuter's dot (MiddleInSight,
 * useRoutesNear): while the routes near follow the middle, and while it flies home after they come
 * back to the commuter. The dot lies dead for exactly as long.
 */

interface HomingInputs {
  /** The routes near followed the middle (nearbyFrom) as last seen. */
  wasFromMiddle: boolean;
  /** They follow it now. */
  isFromMiddle: boolean;
  /** The ghost was flying home. */
  isHoming: boolean;
}

/**
 * Whether the ghost is flying home now. The routes near coming back to the commuter sends it
 * home; their leaving again calls it off; else it flies on till it is home (the page clears it).
 */
export function isHomingNow({ wasFromMiddle, isFromMiddle, isHoming }: HomingInputs): boolean {
  if (isFromMiddle) return false;
  return wasFromMiddle || isHoming;
}

interface GhostOutInputs {
  isFromMiddle: boolean;
  isHoming: boolean;
  /** A card is up over the map: no ghost, and the commuter's dot alive, as drawn. */
  isCardOpen: boolean;
}

/** Whether the ghost is out: drawn at the middle, the commuter's dot dead. */
export function isGhostOut({ isFromMiddle, isHoming, isCardOpen }: GhostOutInputs): boolean {
  return (isFromMiddle || isHoming) && !isCardOpen;
}
