import { metresAlong, type LngLat } from '@/shared/utils/geo';

import type { GetOffProgress, GetOffTrip } from './get-off-countdown';
import { metresEastNorth, placesNear } from './line-places';

/** A move between fixes this long tells the way the commuter goes; a longer gap may turn corners. */
export const WAY_MIN_M = 20;
export const WAY_MAX_M = 300;
/** A fix may be this far off along the line: so near a point, the commuter may be either side. */
const UNSURE_M = 50;

/** `value` counted round a loop `whole` metres long, from 0 up to `whole`. */
export const mod = (value: number, whole: number): number => ((value % whole) + whole) % whole;

type LoopProgress = Pick<GetOffProgress, 'isWaySettled' | 'stopAlongM' | 'shortOfStop'>;

/**
 * On a loop the count runs round till the commuter rides past the stop: from then on the stop is
 * fixed, and beyond it is "past". A fix may land on the other way of a road the loop runs both ways,
 * or a little off along the line, so a step forward past the stop counts only on consistent evidence:
 * - The commuter's way is settled. Boarding where the line runs both ways, or within UNSURE_M of
 *   the stop, the first fix may be on the wrong way or the wrong side of the stop: no step counts
 *   till one on a move that tells the way has settled it. Elsewhere it is settled at boarding.
 * - The fix has no place from UNSURE_M behind where the commuter was up to the stop: if it has,
 *   they may still be short of the stop.
 * - The step is at most WAY_MAX_M longer along the line than the move between the fixes. Riding round
 *   a road's end adds twice the way to the end; a jump across the road far from its end adds more.
 * A step that seems past the stop without the evidence keeps where the commuter was short of it, so a
 * later fix that shows them past it counts from there, if the progress has moved on meanwhile.
 */
export function loopRiddenPast(
  trip: GetOffTrip,
  whole: number,
  fix: LngLat,
  stepped: GetOffProgress,
  previous: GetOffProgress | null,
): LoopProgress {
  if (!trip.isLoop) return {};
  const places = placesNear(trip.line, fix);
  const stopM = metresAlong(trip.line, trip.getOffAt);
  if (!previous) {
    const aheadM = mod(stopM - stepped.alongM, whole);
    return { isWaySettled: places.length < 2 && Math.min(aheadM, whole - aheadM) > UNSURE_M };
  }
  if (previous.stopAlongM !== undefined) return { stopAlongM: previous.stopAlongM };
  const movedM = Math.hypot(...metresEastNorth(previous.at, fix));
  const isWayStep = stepped.alongM > previous.alongM && movedM >= WAY_MIN_M && movedM <= WAY_MAX_M;
  const isWaySettled = previous.isWaySettled === true || isWayStep;
  if (previous.isWaySettled !== true) return { isWaySettled };
  let isCrossing = false;
  for (const from of [previous.shortOfStop, previous]) {
    if (!from) continue;
    const rideM = mod(stepped.alongM - from.alongM, whole);
    const aheadM = mod(stopM - from.alongM, whole);
    if (rideM <= aheadM) continue;
    isCrossing = true;
    const isShort = (alongM: number): boolean =>
      mod(alongM - from.alongM + UNSURE_M, whole) < aheadM + UNSURE_M;
    const isRide = rideM - Math.hypot(...metresEastNorth(from.at, fix)) <= WAY_MAX_M;
    if (isRide && !places.some((place) => isShort(place.alongM)))
      return { isWaySettled, stopAlongM: stepped.alongM - (rideM - aheadM) };
  }
  if (!isCrossing) return { isWaySettled };
  const { alongM, at } = previous;
  return { isWaySettled, shortOfStop: previous.shortOfStop ?? { alongM, at } };
}
