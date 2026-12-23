import type { LngLat } from '@/shared/utils/geo';

import type { Hotspot } from './hotspots';
import {
  isRide,
  lastPassedBefore,
  rideLengthM,
  riddenDirections,
  walksTo,
  type OneRideIndex,
  type RiddenDirection,
} from './one-ride-passes';
import { travelLine } from './ride';
import type { Direction } from './routes';

export type { OneRideIndex };

/** How far a commuter walks, straight-line, to board and from where they get off (go-here README, question 1). */
export const ONE_RIDE_REACH_M = 600;
/** The reach the search widens to, once, when nothing is within `ONE_RIDE_REACH_M`. */
export const ONE_RIDE_WIDE_REACH_M = 1000;

/** One way to get there on one ride: a direction, where to board it and where to get off. */
export interface OneRideOption {
  direction: Direction;
  boardAt: Hotspot;
  getOffAt: Hotspot;
  /** The last hintuan ridden past before `getOffAt`; null with none between. */
  lastPassed: Hotspot | null;
  /** Straight-line metres from the start to `boardAt`. */
  walkToBoardM: number;
  /** Straight-line metres from `getOffAt` to the place. */
  walkFromStopM: number;
  totalWalkM: number;
  /** Metres along the direction's overview line, from `boardAt` to `getOffAt`. */
  rideM: number;
}

export interface OneRideResult {
  /** Best first: least total walk, then the shorter ride, then the direction's name. */
  options: OneRideOption[];
  reachM: number;
  /** True when nothing was within the first reach and the wider one found these options. */
  isWidened: boolean;
}

interface Pair {
  /** The two stops' places in the direction's order. */
  from: number;
  to: number;
  toBoardM: number;
  fromStopM: number;
  walkM: number;
  between: number;
}

/** Least total walk, then fewest hintuans between. */
function bestPair(
  ridden: RiddenDirection,
  start: LngLat,
  place: LngLat,
  reachM: number,
): Pair | null {
  const count = ridden.stops.length;
  const toPlace = walksTo(place, ridden.stops);
  let best: Pair | null = null;
  for (const [from, toBoardM] of walksTo(start, ridden.stops).entries()) {
    if (toBoardM > reachM) continue;
    for (const [to, fromStopM] of toPlace.entries()) {
      if (fromStopM > reachM || !isRide(ridden, from, to)) continue;
      const walkM = toBoardM + fromStopM;
      const between = (to - from + count) % count;
      if (!best || walkM < best.walkM || (walkM === best.walkM && between < best.between)) {
        best = { from, to, toBoardM, fromStopM, walkM, between };
      }
    }
  }
  return best;
}

function optionsWithin(
  start: LngLat,
  place: LngLat,
  all: readonly RiddenDirection[],
  hotspots: readonly Hotspot[],
  reachM: number,
): OneRideOption[] {
  const options: OneRideOption[] = [];
  for (const ridden of all) {
    const pair = bestPair(ridden, start, place, reachM);
    if (!pair) continue;
    const { direction, stops, hasTip } = ridden;
    const [boardAt, getOffAt] = [stops[pair.from], stops[pair.to]];
    options.push({
      direction,
      boardAt,
      getOffAt,
      lastPassed: lastPassedBefore(stops, pair.from, pair.to, hasTip),
      walkToBoardM: pair.toBoardM,
      walkFromStopM: pair.fromStopM,
      totalWalkM: pair.walkM,
      rideM: rideLengthM(direction, travelLine(direction, hotspots), boardAt, getOffAt, hasTip),
    });
  }
  return options.sort(
    (a, b) =>
      a.totalWalkM - b.totalWalkM ||
      a.rideM - b.rideM ||
      (a.direction.name ?? '').localeCompare(b.direction.name ?? ''),
  );
}

/**
 * Every way to get from `start` to `place` on one ride (go-here ticket 01): the directions that
 * pass a hintuan within `reachM` of the start and, later along them, one within `reachM` of the
 * place. One option per direction, its pair with the least total walk. When nothing is within
 * reach the search runs again at 1 km and says so (`isWidened`). The fare over a ride is the trip
 * card's own, from `rideM` (or the full line's length, once it is read).
 */
export function oneRideOptions(
  start: LngLat,
  place: LngLat,
  index: OneRideIndex,
  reachM: number = ONE_RIDE_REACH_M,
): OneRideResult {
  const ridden = riddenDirections(index);
  const options = optionsWithin(start, place, ridden, index.hotspots, reachM);
  if (options.length > 0 || reachM >= ONE_RIDE_WIDE_REACH_M) {
    return { options, reachM, isWidened: false };
  }
  const wider = optionsWithin(start, place, ridden, index.hotspots, ONE_RIDE_WIDE_REACH_M);
  return { options: wider, reachM: ONE_RIDE_WIDE_REACH_M, isWidened: wider.length > 0 };
}
