import { liveryOf, type Livery } from './liveries';
import { isFerry, isRail, type Direction } from './routes';

/*
 * Where each road mode's stripe sits across the road (CONTEXT.md, Lane): its order from the centre,
 * positive to the right of a direction's drawing way, times its lane side. How far off the centre
 * each lane is drawn is the map's (stripe-paint.ts, laneCentre). The publish reads it to know which
 * directions need a side (scripts/publish/lane-sides.mjs). Trains and the ferry run on their own
 * line and have no lane.
 */

/** A lane, centre out: 0 the centre, ±1 either side of it, ±2 outside those. */
export type Lane = -2 | -1 | 0 | 1 | 2;

/**
 * Each road livery's lane: jeep in the centre, UV Express and bus either side of it, E-Jeep and the
 * EDSA Carousel outside them.
 */
export const LANE = {
  jeep: 0,
  'uv-express': 1,
  bus: -1,
  ejeep: 2,
  'edsa-carousel': -2,
} as const satisfies Partial<Record<Livery, Lane>>;

const hasLane = (livery: Livery): livery is keyof typeof LANE => livery in LANE;

/**
 * A direction's lane, by the colour it wears (liveryOf): P2P wears UV Express's and takes its lane,
 * the tricycle Jeep's and the centre. Null for a train or the ferry, by its mode, so a train whose
 * line is not named is still no jeep.
 */
export function laneOf(direction: Direction): Lane | null {
  const { mode } = direction.route;
  if (isRail(mode) || isFerry(mode)) return null;
  const livery = liveryOf(direction);
  return hasLane(livery) ? LANE[livery] : null;
}
