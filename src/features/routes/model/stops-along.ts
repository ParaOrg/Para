import { nearestOnSegment, type LngLat } from '@/shared/utils/geo';

import { besideOf, besideSide, type TravelEnds } from './beside-rule';
import { hotspotRing, type Hotspot } from './hotspots';
import { placeKey } from './places';
import type { ServedRoute } from './routes';
import { inPassingOrder, listedAlong, passedAt } from './timeline';
import { passIndex } from '../geo/pass';
import type { Ring } from '../geo/ring';

export type { TravelEnds } from './beside-rule';

/*
 * The hintuans a direction stops at: every one its line passes (pass.ts, the
 * 5 m rule), and, for a road route, each place it passes no box of whose box
 * stands beside the line on the right of travel (beside.ts). One rule for the
 * links the studio writes from either side, the timeline, the green
 * stretches, a ride's cut and the nightly map-data check (ADR 0013).
 */

/**
 * The hintuans a line stops at, in the order it reaches them. `index` is
 * where along the line, which is what `route_stop.sequence` stores.
 * Terminals are not listed, since a route's ends come from the route itself,
 * except on a loop, which has no ends. Neither are the hintuans this route
 * does not stop at (`servedBy`): the jeep hintuans under a train's track. A
 * road route lists the stations it passes as hintuans, by their own names.
 * `ends`, the direction's own in travel order, tell which way it runs and
 * which places are its ends: a road route that is not a loop has no beside
 * stops without them.
 */
export function hintuansAlong<S extends Hotspot>(
  line: readonly LngLat[],
  hotspots: readonly S[],
  route: ServedRoute,
  ends?: TravelEnds,
): { hotspot: S; index: number }[] {
  const passed = passedAlong(line, hotspots, route);
  const side = besideSide(line, route, ends);
  const placesPassed = new Set(passed.map((p) => placeKey(p.hotspot)));
  const beside = side
    ? hotspots.flatMap((hotspot) => {
        if (placesPassed.has(placeKey(hotspot))) return [];
        const found = besideOf(line, hotspotRing(hotspot), hotspot, route, ends, side);
        return found ? [{ hotspot, index: found.index, at: atOn(line, found.index, hotspot) }] : [];
      })
    : [];
  return [...passed, ...beside]
    .sort(inPassingOrder)
    .map(({ hotspot, index }) => ({ hotspot, index }));
}

/** The hintuans the line passes by the 5 m rule, each where (passedAt). */
export function passedAlong<S extends Hotspot>(
  line: readonly LngLat[],
  hotspots: readonly S[],
  route: ServedRoute,
): { hotspot: S; index: number; at: number }[] {
  return hotspots.flatMap((hotspot) => {
    if (!listedAlong(hotspot, route)) return [];
    const where = passedAt(line, hotspotRing(hotspot), hotspot);
    return where ? [{ hotspot, ...where }] : [];
  });
}

/** How far along its segment the hotspot's middle is, as passedAt breaks a tie. */
const atOn = (line: readonly LngLat[], index: number, hotspot: Hotspot): number =>
  nearestOnSegment(hotspot.point.coordinates, line[index], line[index + 1] ?? line[index]).t;

/**
 * Where a direction stops at one box beside its line, from the box's side:
 * the segment index, as `sequence` stores it, or -1. The same rule as
 * hintuansAlong, so a box saved before or after its route is linked the same
 * way: no box of its place is passed (`hotspots`, every other box as saved),
 * and the box is beside the line. `ring` is the box as drawn, which may not
 * be saved yet. `withinM` lets the map-data check allow for a thinned line.
 */
export function besideIndex(
  line: readonly LngLat[],
  ring: Ring,
  box: Pick<Hotspot, 'id' | 'name' | 'informal' | 'line'>,
  hotspots: readonly Hotspot[],
  route: ServedRoute,
  ends: TravelEnds | undefined,
  withinM?: number,
): number {
  const side = besideSide(line, route, ends);
  if (!side) return -1;
  const key = placeKey(box);
  const placePassed = hotspots.some(
    (o) =>
      o.id !== box.id &&
      placeKey(o) === key &&
      listedAlong(o, route) &&
      passIndex(line, hotspotRing(o)) >= 0,
  );
  if (placePassed) return -1;
  const hintuan = { ...box, kind: 'hintuan' as const };
  return besideOf(line, ring, hintuan, route, ends, side, withinM)?.index ?? -1;
}
