import { metresAlong, type LngLat } from '@/shared/utils/geo';

import type { GetOffProgress, GetOffTrip } from './get-off-countdown';
import { metresEastNorth, mod, WAY_MAX_M, WAY_MIN_M, type LinePlace } from './line-places';

/** A fix may be this far off along the line: so near the stop, the commuter may be either side. */
const UNSURE_M = 50;

/** One fix on a loop, as the countdown has read it. */
export interface LoopFix {
  /** The loop's length. */
  whole: number;
  fix: LngLat;
  /** The places on the line the fix could be on. */
  places: readonly LinePlace[];
  /** The progress the fix gives. */
  stepped: GetOffProgress;
}

/** What a fix tells of the loop: the progress to hand back, and where along the line to count from. */
export interface LoopReading {
  progress: Pick<GetOffProgress, 'isWaySettled' | 'stopAlongM' | 'shortOfStop'>;
  countedM: number;
}

const metresBetween = (a: LngLat, b: LngLat): number => Math.hypot(...metresEastNorth(a, b));

/**
 * On a loop the count runs round till the commuter rides past the stop: from then on the stop is
 * fixed, and beyond it is "past". A fix may land on the other way of a road the loop runs both ways,
 * on a parallel street, or a little off along the line, so the stop is fixed only on evidence:
 * - The commuter's way is settled. Boarding where the line runs both ways, or within UNSURE_M of
 *   the stop, the first fix may be on the wrong way or the wrong side of the stop, and the first
 *   step on a move that tells the way settles it instead. Elsewhere it is settled at boarding.
 * - Two fixes in a row show the commuter past the stop, from where they were before the step that
 *   crossed it. A fix shows it when it has no place from UNSURE_M behind there up to the stop, and
 *   the ride from there is at most WAY_MAX_M longer along the line than the move: riding round a
 *   road's end adds twice the way to the end, and a jump between its ways far from the end adds
 *   more. Till then the count holds short of the stop, moving on only to the farthest place a fix
 *   has that may still be short of it. After a jump it moves on as elsewhere, as the commuter may
 *   be where the jump put them.
 */
export function loopRiddenPast(
  trip: GetOffTrip,
  { whole, fix, places, stepped }: LoopFix,
  previous: GetOffProgress | null,
): LoopReading {
  const read = (progress: LoopReading['progress'], countedM = stepped.alongM): LoopReading => ({
    progress,
    countedM,
  });
  if (!trip.isLoop) return read({});
  const stopM = metresAlong(trip.line, trip.getOffAt);
  const aheadOf = (alongM: number): number => mod(stopM - alongM, whole);
  if (!previous) {
    const aheadM = aheadOf(stepped.alongM);
    return read({ isWaySettled: places.length < 2 && Math.min(aheadM, whole - aheadM) > UNSURE_M });
  }
  if (previous.stopAlongM !== undefined) return read({ stopAlongM: previous.stopAlongM });
  const movedM = metresBetween(previous.at, fix);
  const isWayStep = stepped.alongM > previous.alongM && movedM >= WAY_MIN_M && movedM <= WAY_MAX_M;
  const isWaySettled = previous.isWaySettled === true || isWayStep;
  if (previous.isWaySettled !== true) return read({ isWaySettled });
  const from = previous.shortOfStop ?? { alongM: previous.alongM, at: previous.at };
  const rideM = mod(stepped.alongM - from.alongM, whole);
  const aheadM = aheadOf(from.alongM);
  if (rideM <= aheadM) return read({ isWaySettled });
  const isJump = rideM - metresBetween(from.at, fix) > WAY_MAX_M;
  // How far on from `from` each place the fix has that may still be short of the stop is.
  const shortOffsetsM = places
    .map((place) => mod(place.alongM - from.alongM + UNSURE_M, whole) - UNSURE_M)
    .filter((offsetM) => offsetM < aheadM);
  const isPastShown = !isJump && shortOffsetsM.length === 0;
  if (isPastShown && previous.shortOfStop?.isPastShown === true)
    return read({ isWaySettled, stopAlongM: stepped.alongM - (rideM - aheadM) });
  const heldM = previous.shortOfStop?.countedM ?? from.alongM;
  const countedM = isJump ? heldM : Math.max(heldM, from.alongM + Math.max(...shortOffsetsM));
  const shortOfStop = { alongM: from.alongM, at: from.at, isPastShown, countedM };
  return read({ isWaySettled, shortOfStop }, isJump ? stepped.alongM : countedM);
}
