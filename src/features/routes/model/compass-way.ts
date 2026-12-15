import { haversine, type LngLat } from '@/shared/utils/geo';

import type { WayRule } from './departures';
import { boundOfStep, stepBetween } from './facing-bound';
import { directionLine, isDrawn, isLoop, type Direction } from './routes';

/*
 * Which way round the public map's route list shows each route: one rule (compassWay) for the
 * cards, the list under a tap, the lines it lights, Vice Versa, the ‹ fan and a lone route's tap,
 * handed to them as a WayRule, so only this page carries it (the studio keeps HEAD_FIRST). By
 * default a route leaves from the end nearer the commuter; with no place for them, or neither end
 * clearly nearer, from its north end, or its east end on a route that runs mainly east–west. Vice
 * Versa (`back`) turns every route. Routes that share a place so read from it together: S. Palay
 * → PITX beside S. Palay → GMA Kamuning.
 */

/**
 * How much nearer the commuter one end must be than the other to decide: closer than that, the
 * compass decides, so a few steps never turn a route round.
 */
export const NEARER_BY_M = 500;

/** A route's two ends, its head and its tail, as the points its lines run between. */
export interface RouteEnds {
  head: LngLat;
  tail: LngLat;
}

/**
 * Whether a route leaves from its tail by default: from the end nearer `near`, the commuter's
 * place, when one is nearer by NEARER_BY_M; else from its north end, or its east end where the
 * step between the ends is mainly east–west (|Δlng|·cos lat over |Δlat|, a tie north–south:
 * boundOfStep, which the idle map's facing uses too). Ends at one point leave from the head.
 */
export function startsAtTail({ head, tail }: RouteEnds, near: LngLat | null): boolean {
  if (near) {
    const tailNearerBy = haversine(near, head) - haversine(near, tail);
    if (Math.abs(tailNearerBy) >= NEARER_BY_M) return tailNearerBy > 0;
  }
  const bound = boundOfStep(stepBetween(head, tail));
  return bound === 'Northbound' || bound === 'Eastbound';
}

/**
 * A route's ends from one of its directions' lines: its outbound's first and last points, else its
 * way back's last and first, so both directions are decided from the same two points. Null for a
 * loop, which has no ends, and for a route with nothing drawn.
 */
export function routeEnds(route: readonly Direction[]): RouteEnds | null {
  const v = route.find((d) => !d.reversed && isDrawn(d)) ?? route.find(isDrawn);
  if (!v || isLoop(v)) return null;
  const line = directionLine(v);
  const [first, last] = [line[0], line[line.length - 1]];
  return v.reversed ? { head: last, tail: first } : { head: first, tail: last };
}

/**
 * The `back` a list holds to show `direction`: false on its route's default way, true turned. Its
 * route's ends are read from `all`, which holds its other direction for when its own is a slot. A
 * route with no ends to read keeps its head first.
 */
export function backOf(
  direction: Direction,
  all: readonly Direction[],
  near: LngLat | null,
): boolean {
  const ends = routeEnds(all.filter((v) => v.routeId === direction.routeId));
  return direction.reversed !== (ends ? startsAtTail(ends, near) : false);
}

/** The public map's WayRule from `near`, where the commuter was as the list was built. */
export function compassWay(near: LngLat | null): WayRule {
  return (direction, all) => backOf(direction, all, near);
}
