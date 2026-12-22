import { nearestOnSegment, type LngLat } from '@/shared/utils/geo';

import { besideOf, besideSide } from './beside-rule';
import type { BesideStop, TravelEnds } from './beside-source';
import { boundIndex, type Bounded } from './bound-rule';
import { hotspotRing, type Hotspot } from './hotspots';
import { placeKey } from './places';
import type { ServedRoute } from './routes';
import { inPassingOrder, listedAlong, passedAlong } from './timeline';
import { PASS_WITHIN_M, firstNearIndex } from '../geo/pass';
import { passStretches } from '../geo/pass-runs';
import type { Ring } from '../geo/ring';

export type { TravelEnds } from './beside-source';

/*
 * The hintuans a direction stops at: every one its line passes (pass.ts, the
 * 5 m rule), and, for a road route, each place it passes no box of whose box
 * stands beside the line on the right of travel (beside.ts). One rule for the
 * links the studio writes from either side, the timeline, the green
 * stretches, a ride's cut and the nightly map-data check (ADR 0013). A box bound
 * the other way is neither (bound-rule.ts, ADR 0021). The public page never
 * loads it: it reads what the publish worked out (beside-source.ts).
 */

/**
 * The hintuans a line stops at, in the order it reaches them. `index` is
 * where along the line, which is what `route_stop.sequence` stores.
 * Terminals are not listed, since a route's ends come from the route itself,
 * except on a loop, which has no ends. Neither are the hintuans this route
 * does not stop at (`servedBy`): the jeep hintuans under a train's track. A
 * road route lists the stations it passes as hintuans, by their own names.
 * `ends`, the direction's own in travel order (undefined on a loop), tell
 * which way it runs and which places are its ends: a road route that is not
 * a loop has no beside stops without them.
 */
export function hintuansAlong<S extends Hotspot & Bounded>(
  line: readonly LngLat[],
  hotspots: readonly S[],
  route: ServedRoute,
  ends: TravelEnds | undefined,
): { hotspot: S; index: number }[] {
  const passed = passedAlong(line, hotspots, route).flatMap(({ hotspot, index: first }) => {
    const index = boundIndex(line, hotspotRing(hotspot), hotspot, first, route, ends);
    return index < 0 ? [] : [{ hotspot, index, at: atOn(line, index, hotspot) }];
  });
  const beside = besideFrom(line, hotspots, route, ends).map((b) => ({
    hotspot: b.hotspot,
    index: b.index,
    at: atOn(line, b.index, b.hotspot),
  }));
  return [...passed, ...beside]
    .sort(inPassingOrder)
    .map(({ hotspot, index }) => ({ hotspot, index }));
}

/**
 * The beside rule as a page registers it (beside-source.ts): the beside stops
 * of a line, of the places it passes no box of (placesPassed). The publish,
 * which judges on the full line, gives `passLine`, the thinned line the app
 * cuts on, and a place is passed when the app's own 5 m stretches find a box
 * of it there (passStretches, as rideCut reads them), so no place is left
 * with neither a pass nor a beside stop (beside-file.ts).
 */
export function besideStops(
  line: readonly LngLat[],
  hotspots: readonly (Hotspot & Bounded)[],
  route: ServedRoute,
  ends: TravelEnds | undefined,
  passLine?: readonly LngLat[],
): BesideStop[] {
  if (!passLine) return besideFrom(line, hotspots, route, ends);
  const cut = hotspots.filter((o) => {
    const ring = hotspotRing(o);
    if (!listedAlong(o, route) || passStretches(passLine, ring).length === 0) return false;
    return boundIndex(passLine, ring, o, 0, route, ends) >= 0;
  });
  return besideFrom(line, hotspots, route, ends, new Set(cut.map(placeKey)));
}

/**
 * The places the line passes a box of, by the 5 m rule unless `withinM` says
 * otherwise (the map-data check allows for a thinned line): every box the
 * route stops at counts (listedAlong, boundIndex), a loop's terminal too, but
 * `exceptId`'s, a box being drawn anew. A place passed has no beside stop, on
 * the studio's save and in the check (besideIndex), by this exact distance;
 * the publish judges it on the published line by the app's own stretches
 * instead (passStretches, besideStops), as a ride's cut does.
 */
export function placesPassed(
  line: readonly LngLat[],
  hotspots: readonly (Hotspot & Bounded)[],
  route: ServedRoute,
  ends: TravelEnds | undefined,
  withinM = PASS_WITHIN_M,
  exceptId?: string,
): Set<string> {
  const passed = hotspots.filter((o) => {
    if (o.id === exceptId || !listedAlong(o, route)) return false;
    const ring = hotspotRing(o);
    return boundIndex(line, ring, o, firstNearIndex(line, ring, withinM), route, ends) >= 0;
  });
  return new Set(passed.map(placeKey));
}

/** The boxes the line stops at beside it, of the places not `passed`: by default, those it passes no box of. */
function besideFrom<S extends Hotspot & Bounded>(
  line: readonly LngLat[],
  hotspots: readonly S[],
  route: ServedRoute,
  ends: TravelEnds | undefined,
  passed: ReadonlySet<string> = placesPassed(line, hotspots, route, ends),
): { hotspot: S; index: number; from: number; to: number }[] {
  const side = besideSide(line, route, ends);
  if (!side) return [];
  return hotspots.flatMap((hotspot) => {
    if (passed.has(placeKey(hotspot))) return [];
    const found = besideOf(line, hotspotRing(hotspot), hotspot, route, ends, side);
    return found ? [{ hotspot, ...found }] : [];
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
  box: Pick<Hotspot, 'id' | 'name' | 'informal' | 'line'> & Bounded,
  hotspots: readonly (Hotspot & Bounded)[],
  route: ServedRoute,
  ends: TravelEnds | undefined,
  withinM?: number,
): number {
  const side = besideSide(line, route, ends);
  if (!side) return -1;
  if (placesPassed(line, hotspots, route, ends, PASS_WITHIN_M, box.id).has(placeKey(box)))
    return -1;
  const hintuan = { ...box, kind: 'hintuan' as const };
  return besideOf(line, ring, hintuan, route, ends, side, withinM)?.index ?? -1;
}
