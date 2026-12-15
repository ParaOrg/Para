import type { LngLat } from '@/shared/utils/geo';

import { railBound, type Bound } from './rail-codes';
import { directionLine, isDrawn, isLoop, type Direction } from './routes';

/*
 * Which way round the idle map draws each route: toward the middle of Para's routes, from where
 * the commuter is. North of the middle, the southbound directions; west of it, the eastbound;
 * south, the northbound; east, the westbound. With no place to go by, southbound.
 */

/** The bound shown with no place for the commuter: the owner's default. */
export const NO_PLACE_BOUND: Bound = 'Southbound';

/** Each bound's heading as a unit step east and north. */
const HEADING: Record<Bound, LngLat> = {
  Northbound: [0, 1],
  Southbound: [0, -1],
  Eastbound: [1, 0],
  Westbound: [-1, 0],
};

/**
 * A step east and north between two points on a flat patch, east shrunk by the cosine of their
 * middle latitude, so a degree east weighs what it covers on the ground and a step and its reverse
 * are each other's mirror.
 */
export function stepBetween(from: LngLat, to: LngLat): LngLat {
  const shrink = Math.cos(((from[1] + to[1]) * Math.PI) / 360);
  return [(to[0] - from[0]) * shrink, to[1] - from[1]];
}

/**
 * The bound a step runs on: its larger part, east–west or north–south. An exactly diagonal step
 * goes north–south, Manila's routes and its trains running mostly that way. Null for no step.
 */
export function boundOfStep([east, north]: LngLat): Bound | null {
  if (east === 0 && north === 0) return null;
  if (Math.abs(north) >= Math.abs(east)) return north > 0 ? 'Northbound' : 'Southbound';
  return east > 0 ? 'Eastbound' : 'Westbound';
}

/** The bound toward `centre` from `at`: southbound with no place, or at the centre itself. */
export function boundToward(at: LngLat | null, centre: LngLat): Bound {
  return (at && boundOfStep(stepBetween(at, centre))) ?? NO_PLACE_BOUND;
}

/** A drawn direction's step from its first point to its last. */
function directionStep(direction: Direction): LngLat | null {
  const line = directionLine(direction);
  const [first, last] = [line[0], line[line.length - 1]];
  return first && last && line.length > 1 ? stepBetween(first, last) : null;
}

/**
 * A direction's bound: a train's or the Carousel's as riders say it (railBound), else its line's
 * from start to end. Null for a loop, which has no ends, and for a direction not drawn.
 */
export function directionBound(direction: Direction): Bound | null {
  if (isLoop(direction) || !isDrawn(direction)) return null;
  const step = directionStep(direction);
  return railBound(direction) ?? (step && boundOfStep(step));
}

/** How far a direction's start-to-end step runs toward a bound, as a share of its length. */
function towardness(direction: Direction, bound: Bound): number {
  const step = directionStep(direction);
  if (!step) return -Infinity;
  const length = Math.hypot(step[0], step[1]);
  const [east, north] = HEADING[bound];
  return length === 0 ? 0 : (step[0] * east + step[1] * north) / length;
}

/**
 * The drawn directions the idle map shows, one per route, facing `bound`: the one on that bound;
 * when none is (a route across it), the one whose line runs most toward it; on an exact tie, the
 * outbound one, the first given among equals. A loop shows its outbound direction, and a route
 * with one drawn direction that one. Kept in the order given.
 */
export function facingDirections<T extends Direction>(directions: readonly T[], bound: Bound): T[] {
  const byRoute = new Map<string, T[]>();
  for (const direction of directions) {
    if (!isDrawn(direction)) continue;
    byRoute.set(direction.routeId, [...(byRoute.get(direction.routeId) ?? []), direction]);
  }
  const shown = new Set<T>();
  for (const drawn of byRoute.values()) shown.add(facingOne(drawn, bound));
  return directions.filter((direction) => shown.has(direction));
}

/** One route's drawn directions (one or more): the one facing `bound`. */
function facingOne<T extends Direction>(drawn: readonly T[], bound: Bound): T {
  // Stable: the outbound first, and among equals the order given.
  const outboundFirst = [...drawn].sort((a, b) => Number(a.reversed) - Number(b.reversed));
  const [first] = outboundFirst;
  // A loop's line ends where it starts: which way it leans says nothing.
  if (first && outboundFirst.some(isLoop)) return first;
  const onBound = outboundFirst.filter((direction) => directionBound(direction) === bound);
  const choices = onBound.length > 0 ? onBound : outboundFirst;
  return choices.reduce((best, direction) =>
    towardness(direction, bound) > towardness(best, bound) ? direction : best,
  );
}
