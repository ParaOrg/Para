import type { Hotspot } from '@/features/routes/model/hotspots';
import type { DirectionRow, RouteRow } from '@/features/routes/model/routes';
import type { LngLat } from '@/shared/utils/geo';

import { otherWayName } from './direction-tabs';
import { outboundFor, returnTripNotices } from '../drawing/loop-closing';
import { runsSameWay } from '../drawing/same-way';

/**
 * The notes on a line drawn into a route's empty slot: how far each end is from the other way's,
 * that way named as its tab is; its last point's only once it is the line's end (`hasEnd`). None
 * without a route, or for an edit.
 */
export function returnTripNotes(
  directions: readonly DirectionRow[],
  routeId: string | null,
  hotspots: readonly Hotspot[],
  drawn: readonly LngLat[],
  hasEnd = true,
): string[] {
  if (!routeId) return [];
  const otherName = otherWayName(directions, routeId);
  return returnTripNotices(directions, routeId, hotspots, drawn, otherName, hasEnd);
}

interface LineIs {
  /** Its last point is where it ends (lineEnds). */
  hasEnd: boolean;
  /** Picked as a whole line, not drawn point by point. */
  isWhole: boolean;
}

/** What a line drawn for a route's empty slot, if any, has to say of the route's other way. */
export function otherWayNotes(
  directions: readonly DirectionRow[],
  route: RouteRow | null,
  hotspots: readonly Hotspot[],
  line: readonly LngLat[],
  is: LineIs,
) {
  const routeId = route?.id ?? null;
  const loop = returnTripNotes(directions, routeId, hotspots, line);
  return {
    loop,
    /** The same while the line is drawn: nothing of an end it has not reached. */
    loopSoFar: is.hasEnd ? loop : returnTripNotes(directions, routeId, hotspots, line, false),
    sameWay: routeId && is.isWhole ? sameWayNotice(directions, routeId, hotspots, line) : null,
  };
}

/**
 * What the panel says when a line picked for a route's empty slot plainly runs the same way
 * as the route's drawn direction; null when it does not, or there is nothing to compare.
 */
export function sameWayNotice(
  directions: readonly DirectionRow[],
  routeId: string,
  hotspots: readonly Hotspot[],
  line: readonly LngLat[],
): string | null {
  const drawn = outboundFor(directions, routeId, hotspots);
  if (!drawn || !runsSameWay(line, drawn)) return null;
  return `This line runs the same way as ${otherWayName(directions, routeId)}, and the empty slot is for the other way. Check it, or redraw it from its other end, before you save.`;
}
