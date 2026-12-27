import { fareFor, tripFacts } from '@/features/routes/cards/trip-facts';
import { farePesos } from '@/features/routes/cards/trip-fare';
import type { Hotspot } from '@/features/routes/model/hotspots';
import { otherRoutesFrom } from '@/features/routes/model/other-routes';
import { isDrawn, isLoop, type Direction } from '@/features/routes/model/routes';
import { directionRowParts } from '@/features/routes/model/row-name';
import type { TimelineRow } from '@/features/routes/model/timeline';
import type { EndsTimeline, PastEnd, TripTimeline } from '@/features/routes/model/trip-timeline';

import { kmWords, modeWord } from '../common/direction-words';

/**
 * Where a route stands: a draft stored for it, what is on the map, or not known yet (its draft
 * still being read, or not readable).
 */
export type RouteStatus = 'draft' | 'published' | 'unknown';

/** One of the Stops' rows: `beyond`, a hintuan the line passes before the Start or past the End. */
export interface RouteStop extends TimelineRow {
  beyond?: PastEnd;
}

/**
 * A direction's stops in the order it rides them: its start, its hintuans, its end, and the
 * hintuans its line passes before the Start and past the End, above and under them. A loop leaves
 * from its tip and comes back to it, so the tip is listed once, at the top, never again at the
 * foot as a second stop of the same name.
 */
export function routeStops(timeline: EndsTimeline, isLoopRoute: boolean): RouteStop[] {
  const ends = isLoopRoute
    ? [timeline.from, ...timeline.between]
    : [timeline.from, ...timeline.between, timeline.to];
  return [
    ...timeline.before.map((r) => ({ ...r, beyond: 'start' as const })),
    ...ends.filter((row) => row !== null),
    ...timeline.after.map((r) => ({ ...r, beyond: 'end' as const })),
  ];
}

/** The Status of a route: a draft only is a draft; otherwise whether one is stored, once read. */
export function routeStatus(isDraftOnly: boolean, hasDraft: boolean | undefined): RouteStatus {
  if (isDraftOnly || hasDraft) return 'draft';
  return hasDraft === undefined ? 'unknown' : 'published';
}

/** A route's facts as its panel writes them, a fare or a mode undefined while not known yet. */
export interface RouteFacts {
  /** The whole ride, from the Start to the End: "2.6 km". */
  distance: string;
  fare: string | undefined;
  mode: string | undefined;
  stops: number;
  /** Once round, rather than from one end to the other. */
  isLoop: boolean;
}

/**
 * A direction's length, its regular fare, what rides it and its stops. A road vehicle reads as on
 * the public map ("Jeep"); a train, P2P or tricycle keeps the studio's own word.
 */
export function routeFacts(
  direction: Direction,
  directions: readonly Direction[],
  timeline: TripTimeline,
): RouteFacts {
  const { metres } = tripFacts(direction, directions, timeline);
  const fare = fareFor(direction, metres, timeline);
  return {
    distance: kmWords(metres),
    fare: fare && farePesos(fare, false),
    mode: modeWord(direction),
    stops: routeStops(timeline, isLoop(direction)).length,
    isLoop: isLoop(direction),
  };
}

/** What a direction is, in a line: "Jeep · via Liwasan", "Jeep · goes round, one direction". */
export function aboutLine(direction: Direction): string {
  const { via } = directionRowParts(direction);
  return [
    modeWord(direction),
    via && `via ${via}`,
    isLoop(direction) && 'goes round, one direction',
  ]
    .filter(Boolean)
    .join(' · ');
}

/** Another route out of the place a direction starts at, and whether it is drawn back as well. */
export interface RouteFromHere<V extends Direction> {
  direction: V;
  isBothWays: boolean;
}

/** The other routes out of the place `direction` starts at. */
export function routesFromHere<V extends Direction>(
  direction: V,
  directions: readonly V[],
  hotspots: readonly Hotspot[],
): RouteFromHere<V>[] {
  return otherRoutesFrom(directions, direction, hotspots).map((v) => ({
    direction: v,
    isBothWays: directions.some((w) => w.routeId === v.routeId && w.id !== v.id && isDrawn(w)),
  }));
}
