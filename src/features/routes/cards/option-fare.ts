import { lineLength, type LngLat } from '@/shared/utils/geo';

import { fareFor, pickedFareFor } from './trip-facts';
import { farePesos, type Fare } from './trip-fare';
import { SAME_M } from '../model/end-boxes';
import type { LineStringGeoJSON } from '../model/geojson-schema';
import type { Hotspot } from '../model/hotspots';
import type { OneRideOption } from '../model/one-ride-options';
import { placeKey } from '../model/places';
import { rideSpan, rideToEnd, travelLine } from '../model/ride';
import { directionLine, isLoop, isRail, type Direction } from '../model/routes';
import { otherStopsM } from '../model/row-run';
import { stopPasses } from '../model/skips-box';
import { rowOfBox, type TimelineRow } from '../model/timeline';
import { tripRows, tripTimeline, wholeRideMetres, type TripTimeline } from '../model/trip-timeline';

/*
 * An option of Go here as its trip has it: its two hintuans picked, and its fare, which is the
 * route's trip card's for the same ride, so the two can never say two.
 */

/** The map's hotspots, and those a direction passes along its line (useSavedHotspots). */
export interface OptionStops {
  hotspots: readonly Hotspot[];
  hotspotsAlong: (directionId: string, line: readonly LngLat[]) => Hotspot[];
}

/** What an option picks on its trip: the start's row and the end's, or the End itself. */
export interface OptionPicks {
  startId: string | null;
  pickedId: string | null;
  endPicked: 'to' | null;
}

/**
 * Whether a ride at `box` is at the trip's own end, `endM` along its line: the box the end lies in,
 * or one of its place no line stops at. Any other box is a stop of its own, its ride cut there,
 * where the map marks it, though the end's place has it too. A train's is its station's row, on that
 * pass of it: a line may pass the place it leaves again further on, or the one it ends at early,
 * with other stations between.
 */
function isAtEnd(
  direction: Direction,
  hotspots: readonly Hotspot[],
  box: Hotspot,
  end: TimelineRow | null,
  endM: number,
): boolean {
  if (isLoop(direction) || !end || rowOfBox(box, [end], hotspots) === null) return false;
  const line = travelLine(direction, hotspots);
  const passes = stopPasses(line, box, direction);
  if (passes.length === 0) return true;
  if (!isRail(direction.route.mode)) {
    const isLineEnd = endM <= SAME_M || endM >= lineLength(line) - SAME_M;
    return isLineEnd && passes.some(({ from, to }) => from - SAME_M <= endM && endM <= to + SAME_M);
  }
  if (box.id === end.id) return true;
  const [pass] = passes;
  const [first, last] = [Math.min(pass.from, endM), Math.max(pass.to, endM)];
  return !otherStopsM(direction, line, hotspots, placeKey(box)).some((m) => m > first && m < last);
}

function picksOn(
  direction: Direction,
  timeline: TripTimeline,
  { boardAt, getOffAt }: Pick<OneRideOption, 'boardAt' | 'getOffAt'>,
  hotspots: readonly Hotspot[],
): OptionPicks {
  const { from, to, span } = timeline;
  // A train is priced by its stations' rows; every other ride by the metres between its boxes.
  const idOf = (box: Hotspot) =>
    (isRail(direction.route.mode) ? rowOfBox(box, tripRows(timeline), hotspots) : null) ?? box.id;
  const isToEnd = isAtEnd(direction, hotspots, getOffAt, to, span.toM);
  return {
    startId: isAtEnd(direction, hotspots, boardAt, from, span.fromM) ? null : idOf(boardAt),
    pickedId: isToEnd ? null : idOf(getOffAt),
    endPicked: isToEnd ? 'to' : null,
  };
}

const timelineOf = (direction: Direction, { hotspots, hotspotsAlong }: OptionStops) =>
  tripTimeline(direction, hotspots, hotspotsAlong(direction.id, directionLine(direction)));

/**
 * What an option's trip opens with, its two hintuans picked: each by the box the option was found
 * by, so a place the route passes twice is boarded, or left, on the right pass; an end of the route
 * as that end, which no box need be passed at.
 */
export function optionPicks(
  option: Pick<OneRideOption, 'direction' | 'boardAt' | 'getOffAt'>,
  stops: OptionStops,
): OptionPicks {
  return picksOn(option.direction, timelineOf(option.direction, stops), option, stops.hotspots);
}

/**
 * An option's fare on the direction's full line, by the trip card's own rule: the ride between its
 * two hintuans (pickedFareFor), or the whole ride from end to end (fareFor). Undefined where no
 * rule prices it. Never shown from an overview line, whose metres are not the ride's (fareRoom).
 */
export function optionFare(
  option: Pick<OneRideOption, 'direction' | 'boardAt' | 'getOffAt'>,
  fullLine: LineStringGeoJSON,
  stops: OptionStops,
): Fare | undefined {
  const direction: Direction = { ...option.direction, shape: fullLine };
  const { hotspots } = stops;
  const timeline = timelineOf(direction, stops);
  const { startId, pickedId, endPicked } = picksOn(direction, timeline, option, hotspots);
  if (startId === null && pickedId === null) {
    return fareFor(direction, wholeRideMetres(direction, timeline.span), timeline);
  }
  const ride =
    startId !== null && pickedId === null
      ? rideToEnd(direction, hotspots, startId, 'to', null, true)
      : rideSpan(direction, hotspots, startId, pickedId, null, true);
  return pickedFareFor(direction, ride?.metres, timeline, startId, pickedId, endPicked);
}

/**
 * The room an option's fare will take, before its full line is read: as many digits, and a range
 * where it will be one, all of them 0. Worked out from the overview line, which is near enough for
 * a width and for nothing a commuter reads. Null where no rule will price the ride.
 */
export function fareRoom(
  option: Pick<OneRideOption, 'direction' | 'boardAt' | 'getOffAt'>,
  stops: OptionStops,
  isDiscounted: boolean,
): string | null {
  const { shape } = option.direction;
  const fare = shape && optionFare(option, shape, stops);
  return fare ? farePesos(fare, isDiscounted).replace(/\d/g, '0') : null;
}
