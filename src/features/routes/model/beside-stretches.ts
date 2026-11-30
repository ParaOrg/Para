import { sliceLine, type LngLat } from '@/shared/utils/geo';

import { besideOf, besideSide, travelEndsOf } from './beside-rule';
import { hotspotRing, type Hotspot } from './hotspots';
import { placeKey } from './places';
import type { Direction } from './routes';
import { passedAlong } from './stops-along';
import { metresOf, pointAlong } from '../geo/passes-along';

/*
 * What a beside stop (ADR 0013) puts on the map: the green stretch along the
 * line beside its box, and a ride's cut at the middle of it.
 */

/**
 * The stretches of `line`, the direction's own as drawn, beside the boxes it
 * stops at beside it: the green stretches the 5 m rule does not paint, box by
 * box in the hotspots' order.
 */
export function besideStretches(
  v: Direction,
  line: readonly LngLat[],
  hotspots: readonly Hotspot[],
): { hotspot: Hotspot; stretch: LngLat[] }[] {
  if (!v.route) return [];
  const route = v.route;
  const ends = travelEndsOf(v, hotspots);
  const side = besideSide(line, route, ends);
  if (!side) return [];
  const placesPassed = new Set(passedAlong(line, hotspots, route).map((p) => placeKey(p.hotspot)));
  return hotspots.flatMap((hotspot) => {
    if (placesPassed.has(placeKey(hotspot))) return [];
    const found = besideOf(line, hotspotRing(hotspot), hotspot, route, ends, side);
    return found ? [{ hotspot, stretch: sliceLine(line, found.from, found.to) }] : [];
  });
}

/**
 * The dots of a row whose place the ride passes no box of: each box of it the
 * line runs beside, at the middle of that stretch, in metres along `ride`
 * (the travel line, so the right of travel is its right). What rideCut cuts
 * at when the 5 m rule gives it none.
 */
export function besideDots(
  v: Direction,
  ride: readonly LngLat[],
  hotspots: readonly Hotspot[],
  place: string,
): { hotspotId: string; at: LngLat; metres: number }[] {
  if (!v.route) return [];
  const route = v.route;
  const ends = travelEndsOf(v, hotspots);
  if (!besideSide(ride, route, ends)) return [];
  const along = metresOf(ride);
  return hotspots.flatMap((s) => {
    if (placeKey(s) !== place) return [];
    const found = besideOf(ride, hotspotRing(s), s, route, ends, 1);
    if (!found) return [];
    const metres = (found.from + found.to) / 2;
    return [{ hotspotId: s.id, at: pointAlong(ride, along, metres), metres }];
  });
}
