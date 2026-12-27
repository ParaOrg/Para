import { pointToSegmentM, type LngLat } from '@/shared/utils/geo';

import type { Hotspot } from './hotspots';
import { directionEndHotspots, directionLine, isLoop, type Direction } from './routes';

/**
 * How far a route's end may stand from its line and still be where a ride starts or ends. A
 * terminal is often some streets off the drawn road, but a line that stops kilometres short is
 * not drawn to its end yet, and no one can be sent there.
 */
const END_REACH_M = 1000;

/** The two hotspots a direction runs between; null for one its line does not come near. */
export interface DirectionEnds {
  from: Hotspot | null;
  to: Hotspot | null;
}

/**
 * Where a direction leaves from and where it goes, whether or not it is linked to them: a route's
 * end is often not (the links are the boxes its line passes). Both null on a loop, which has none.
 */
export function directionEnds(
  direction: Direction,
  hotspotOf: ReadonlyMap<string, Hotspot>,
): DirectionEnds {
  if (isLoop(direction)) return { from: null, to: null };
  const line = directionLine(direction);
  const near = (id: string | null) => {
    const hotspot = hotspotOf.get(id ?? '');
    return hotspot && isNear(hotspot.point.coordinates, line) ? hotspot : null;
  };
  const { fromHotspot, toHotspot } = directionEndHotspots(direction);
  return { from: near(fromHotspot), to: near(toHotspot) };
}

const isNear = (at: LngLat, line: readonly LngLat[]): boolean =>
  line.some((point, i) => i > 0 && pointToSegmentM(at, line[i - 1], point) <= END_REACH_M);
