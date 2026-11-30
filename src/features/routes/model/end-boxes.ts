import type { LngLat } from '@/shared/utils/geo';

import { hotspotRing, type Hotspot } from './hotspots';
import { placeKey } from './places';
import { directionEndHotspots, isLoop, servedBy, type Direction, type ServedRoute } from './routes';
import { metresOf, passesAlong } from '../geo/passes-along';

/*
 * Where a direction's own ends lie along its travel line: the Start on the
 * first box of its head's place, once the line passes the route's own head
 * box, and the End on the last box of its tail's place, once the line passes
 * the route's own tail box: one rule, mirrored. Its Start and End labels sit
 * there (end-labels.ts), and a ride from the Start or to the End starts or
 * stops there (ride.ts): one rule for the map, the ride and the fare.
 */

/** One pass of a box a direction stops at, in metres along its travel line; `m`, its middle. */
export interface BoxPass {
  hotspot: Hotspot;
  from: number;
  to: number;
  m: number;
}

/**
 * Where the Start (`fromM`) and the End (`toM`) lie along a travel line
 * `lineM` long; `passes`, every pass of every box the direction stops at, in
 * travel order; and `headPass` and `tailPass`, the passes the Start and End
 * sit on, when they lie off the line's own first and last points.
 */
export interface EndBoxes {
  fromM: number;
  toM: number;
  lineM: number;
  passes: BoxPass[];
  headPass?: BoxPass;
  tailPass?: BoxPass;
}

/** Closer than this, two places along a line are one: a pass that reaches the line's end is in its box. */
export const SAME_M = 1;

/**
 * The passes of every box of `own`'s place, in travel order, once the line
 * passes `own` itself; none when it never does, or there is no `own`.
 */
function placePasses(passes: readonly BoxPass[], own: Hotspot | undefined): BoxPass[] {
  if (!own || !passes.some((p) => p.hotspot === own)) return [];
  const place = placeKey(own);
  return passes.filter((p) => placeKey(p.hotspot) === place);
}

/**
 * Where a ride between a direction's own ends starts and stops along `line`,
 * its travel line: the middle of the line's first pass of any box of the
 * head's place, when the line passes the route's own head box, and of its last
 * pass of any box of the tail's place, when it passes the route's own tail
 * box. Each stays at the line's own first or last point when the line starts
 * or stops in that box, or never passes the route's own head or tail box; both
 * stay when the End would come before the Start.
 * `ends` null, a loop or a direction with no route: no ends to move.
 */
export function endBoxesAlong(
  line: readonly LngLat[],
  hotspots: readonly Hotspot[],
  ends: { route: ServedRoute; head?: Hotspot; tail?: Hotspot } | null,
): EndBoxes {
  const along = metresOf(line);
  const lineM = along[along.length - 1];
  const tips = { fromM: 0, toM: lineM, lineM, passes: [] };
  if (!ends) return tips;
  const { route, head, tail } = ends;
  const passes = hotspots
    .filter((s) => s.area && servedBy(s, route))
    .flatMap((s) =>
      passesAlong(line, along, hotspotRing(s)).map((p) => ({
        hotspot: s,
        ...p,
        m: (p.from + p.to) / 2,
      })),
    )
    .sort((a, b) => a.m - b.m);
  const headPass = placePasses(passes, head).at(0);
  const tailPass = placePasses(passes, tail).at(-1);
  const movedHead = headPass && headPass.from > SAME_M ? headPass : undefined;
  const movedTail = tailPass && tailPass.to < lineM - SAME_M ? tailPass : undefined;
  const fromM = movedHead?.m ?? 0;
  const toM = movedTail?.m ?? lineM;
  if (toM < fromM) return { ...tips, passes };
  return { fromM, toM, lineM, passes, headPass: movedHead, tailPass: movedTail };
}

/** A direction's own ends along `line`, its travel line (travelLine), as endBoxesAlong finds them. */
export function directionEndBoxes(
  v: Direction,
  hotspots: readonly Hotspot[],
  line: readonly LngLat[],
): EndBoxes {
  const { fromHotspot, toHotspot } = directionEndHotspots(v);
  const find = (id: string | null) => hotspots.find((s) => s.id === id);
  const ends =
    isLoop(v) || !v.route
      ? null
      : { route: v.route, head: find(fromHotspot), tail: find(toHotspot) };
  return endBoxesAlong(line, hotspots, ends);
}
