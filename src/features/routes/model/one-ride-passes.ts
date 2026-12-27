import { haversine, lineLength, metresAlong, sliceLine, type LngLat } from '@/shared/utils/geo';

import { directionEnds } from './direction-ends';
import type { Hotspot, HotspotLink } from './hotspots';
import { placeKey } from './places';
import { directionLine, isLoop, type Direction } from './routes';
import { stopPasses } from './skips-box';
import { drawnFromTheEnd, orderLinked } from './timeline';

/** What the search reads: the published index's directions, hotspots and links. */
export interface OneRideIndex {
  directions: readonly Direction[];
  hotspots: readonly Hotspot[];
  links: readonly HotspotLink[];
}

/** A direction and the hintuans it passes, in the order it is ridden. */
export interface RiddenDirection {
  direction: Direction;
  stops: Hotspot[];
  /** The place each of `stops` is a box of (placeKey). */
  places: string[];
  /** A loop: its order runs on round its tip. */
  hasTip: boolean;
}

/**
 * Every direction with a line drawn, and its hintuans in travel order, between the places it leaves
 * from and goes to, linked or not (directionEnds, as boardingPlaces has it).
 */
export function riddenDirections({ directions, hotspots, links }: OneRideIndex): RiddenDirection[] {
  const hotspotOf = new Map(hotspots.map((hotspot) => [hotspot.id, hotspot]));
  const linksOf = new Map<string, HotspotLink[]>();
  for (const link of links) {
    const own = linksOf.get(link.directionId);
    if (own) own.push(link);
    else linksOf.set(link.directionId, [link]);
  }
  return directions.flatMap((direction) => {
    const drawn = directionLine(direction);
    if (drawn.length < 2) return [];
    // The links run the way the line was drawn, ties apart by place (orderLinked), as the timeline.
    const linked = (linksOf.get(direction.id) ?? []).flatMap((link) => {
      const hotspot = hotspotOf.get(link.hotspotId);
      return hotspot ? [{ hotspot, sequence: link.sequence }] : [];
    });
    const stops = orderLinked(linked, drawn);
    if (isTurnedRound(direction, drawn, hotspotOf)) stops.reverse();
    const { from, to } = directionEnds(direction, hotspotOf);
    const isLinked = (end: Hotspot) => linked.some(({ hotspot }) => hotspot.id === end.id);
    if (from && !isLinked(from)) stops.unshift(from);
    if (to && !isLinked(to)) stops.push(to);
    return [{ direction, stops, places: stops.map(placeKey), hasTip: isLoop(direction) }];
  });
}

/**
 * Whether a direction is ridden from its stop at `from` to the one at `to`. Two boxes of one place
 * are no ride. A loop's order runs round its tip, so any later hintuan counts; a line's only those
 * after.
 */
export function isRide({ places, hasTip }: RiddenDirection, from: number, to: number): boolean {
  return places[from] !== places[to] && (hasTip || to > from);
}

/** Straight-line metres from a point to each stop. */
export const walksTo = (at: LngLat, stops: readonly Hotspot[]): number[] =>
  stops.map((stop) => haversine(at, stop.point.coordinates));

/**
 * The ride along the travel line: boarding's nearest place on it to the get-off's nearest after.
 * A box with a bound is where the direction stops at it, which may not be the nearest pass.
 */
export function rideLengthM(
  direction: Direction,
  line: readonly LngLat[],
  from: Hotspot,
  to: Hotspot,
  hasTip: boolean,
): number {
  const whole = lineLength(line);
  const stopM = (s: Hotspot) => {
    const [pass] = s.bound ? stopPasses(line, s, direction) : [];
    return pass ? (pass.from + pass.to) / 2 : undefined;
  };
  const boardM = stopM(from) ?? metresAlong(line, from.point.coordinates);
  const offM = stopM(to);
  if (offM !== undefined && (hasTip || offM > boardM)) return (offM - boardM + whole) % whole;
  const onward = hasTip
    ? [...sliceLine(line, boardM, whole), ...sliceLine(line, 0, boardM)]
    : sliceLine(line, boardM, whole);
  return metresAlong(onward, to.point.coordinates);
}

/** Whether the line was drawn from where the ride ends, as travelLine and the timeline decide it. */
function isTurnedRound(
  direction: Direction,
  drawn: readonly LngLat[],
  hotspotOf: ReadonlyMap<string, Hotspot>,
): boolean {
  if (isLoop(direction)) return false;
  const head = hotspotOf.get(direction.route?.headHotspotId ?? '');
  const tail = hotspotOf.get(direction.route?.tailHotspotId ?? '');
  const [from, to] = direction.reversed ? [tail, head] : [head, tail];
  return !!from && !!to && drawnFromTheEnd(drawn[0], from, to);
}

/**
 * The last hintuan ridden past before the one at `to`, of the `stops` a direction makes in travel
 * order; null with none between, and where its name would send a rider off too soon: another box of
 * the place got off at, the stop right after the hintuan before it, or the place boarded at, passed
 * again, right after boarding. A terminal is no hintuan on the way but on a loop, as on the timeline.
 */
export function lastPassedBefore(
  stops: readonly Hotspot[],
  from: number,
  to: number,
  hasTip: boolean,
): Hotspot | null {
  const ownPlaces = [placeKey(stops[from]), placeKey(stops[to])];
  for (let back = 1; back < stops.length; back += 1) {
    const i = (to - back + stops.length) % stops.length;
    if (i === from) return null;
    const isListed = hasTip || stops[i].kind !== 'terminal';
    if (isListed) return ownPlaces.includes(placeKey(stops[i])) ? null : stops[i];
  }
  return null;
}
