import type { LngLat } from '@/shared/utils/geo';

import { fareFor, pickedFareFor } from './trip-facts';
import type { Fare } from './trip-fare';
import type { LineStringGeoJSON } from '../model/geojson-schema';
import type { Hotspot } from '../model/hotspots';
import { usableNear, type CommuterWhere } from '../model/loop-tip';
import type { OneRideOption } from '../model/one-ride-options';
import { rideSpan, rideToEnd } from '../model/ride';
import { directionLine, isLoop, type Direction } from '../model/routes';
import { loopTip, rowOfBox } from '../model/timeline';
import { tripRows, tripTimeline, wholeRideMetres, type TripTimeline } from '../model/trip-timeline';

/*
 * An option of Go here as its trip card would have it: its two hintuans as the trip's picks, and
 * the fare the trip card would say for them, so the row and the trip can never disagree.
 */

/** The map's hotspots, and those a direction passes along its line (useSavedHotspots). */
export interface OptionStops {
  hotspots: readonly Hotspot[];
  hotspotsAlong: (directionId: string, line: readonly LngLat[]) => Hotspot[];
}

/** A trip's picks (useRidePicks' KeptPicks): a null start is where the direction leaves. */
export interface OptionPicks {
  startId: string | null;
  pickedId: string | null;
  endPicked: 'to' | null;
}

type BoardAndGetOff = Pick<OneRideOption, 'boardAt' | 'getOffAt'>;

/** The two hintuans on the trip's rows: an end's place is that end, every other its row. */
function picksOn(
  timeline: TripTimeline,
  { boardAt, getOffAt }: BoardAndGetOff,
  hotspots: readonly Hotspot[],
): OptionPicks {
  const rows = tripRows(timeline);
  const board = rowOfBox(boardAt, rows, hotspots) ?? boardAt.id;
  const getOff = rowOfBox(getOffAt, rows, hotspots) ?? getOffAt.id;
  const isToEnd = getOff === timeline.to?.id;
  return {
    startId: board === timeline.from?.id ? null : board,
    pickedId: isToEnd ? null : getOff,
    endPicked: isToEnd ? 'to' : null,
  };
}

/**
 * An option's picks for the trip it opens. A loop's trip leaves from its tip, which the trip
 * chooses from where the commuter is as it opens (useLoopTip): the same rule here, or a hintuan
 * that is the tip would be picked as a row it is not.
 */
export function optionPicks(
  option: OneRideOption,
  { hotspots, hotspotsAlong }: OptionStops,
  where: CommuterWhere | null,
): OptionPicks {
  const { direction } = option;
  const along = hotspotsAlong(direction.id, directionLine(direction));
  const tipId = isLoop(direction) ? loopTip(along, usableNear(along, where), null) : null;
  return picksOn(tripTimeline(direction, hotspots, along, tipId), option, hotspots);
}

/**
 * An option's fare on the direction's full line, by the trip card's own rule: the ride between its
 * two hintuans (pickedFareFor), or the whole ride from end to end (fareFor). Undefined where no
 * rule prices it. Never asked of an overview line, whose metres are not the ride's.
 */
export function optionFare(
  option: OneRideOption,
  fullLine: LineStringGeoJSON,
  { hotspots, hotspotsAlong }: OptionStops,
): Fare | undefined {
  const direction: Direction = { ...option.direction, shape: fullLine };
  const along = hotspotsAlong(direction.id, fullLine.coordinates);
  const timeline = tripTimeline(direction, hotspots, along);
  const { startId, pickedId, endPicked } = picksOn(timeline, option, hotspots);
  if (startId === null && pickedId === null) {
    return fareFor(direction, wholeRideMetres(direction, timeline.span), timeline);
  }
  const ride =
    startId !== null && pickedId === null
      ? rideToEnd(direction, hotspots, startId, 'to')
      : rideSpan(direction, hotspots, startId, pickedId);
  return pickedFareFor(direction, ride?.metres, timeline, startId, pickedId, endPicked);
}
