import { directionEndBoxes } from './end-boxes';
import type { Hotspot } from './hotspots';
import { routeTimeline, travelLine } from './ride';
import type { Direction } from './routes';
import type { Timeline } from './timeline';

/**
 * Where the whole ride from a trip's Start to its End lies along its travel
 * line, in metres (directionEndBoxes): `fromM` and `toM`, and `lineM`, the
 * length of the line they were measured on, the overview or the full line.
 */
export interface TripSpan {
  fromM: number;
  toM: number;
  lineM: number;
}

/** A trip's timeline, as its card reads it: its rows, and where its whole ride lies. */
export interface TripTimeline extends Timeline {
  span: TripSpan;
}

/** The open trip's timeline (routeTimeline), with where its whole ride lies along its line. */
export function tripTimeline(
  v: Direction,
  hotspots: readonly Hotspot[],
  along: readonly Hotspot[],
  tipId: string | null = null,
): TripTimeline {
  const { fromM, toM, lineM } = directionEndBoxes(v, hotspots, travelLine(v, hotspots));
  return { ...routeTimeline(v, hotspots, along, tipId), span: { fromM, toM, lineM } };
}

/**
 * The whole ride's metres, from the Start to the End: the line's length on its
 * full line (the index's `metres`, so an overview never prices it), less what
 * it runs before the Start and after the End, measured on the line the trip
 * holds. A few metres off on an overview, exact once the full line is read.
 */
export function wholeRideMetres(v: Direction, { fromM, toM, lineM }: TripSpan): number {
  return (v.metres ?? lineM) - fromM - (lineM - toM);
}
