import { haversine, lineLength, metresAlong, type LngLat } from '@/shared/utils/geo';

import {
  metresEastNorth,
  mod,
  placesNear,
  WAY_MAX_M,
  WAY_MIN_M,
  type LinePlace,
} from './line-places';
import { loopRiddenPast } from './loop-ridden-past';

/** Within this many metres of the stop, the commuter is at it. */
export const GET_OFF_HERE_M = 50;
/** With no hintuan left before the stop, the reminder says "next" from this far. */
export const GET_OFF_NEXT_M = 400;

/** The trip as the countdown reads it. */
export interface GetOffTrip {
  line: readonly LngLat[];
  /** Where the commuter gets off. */
  getOffAt: LngLat;
  /** The hintuans the direction stops at, in any order. The stop itself may be among them. */
  hintuans: readonly LngLat[];
  isLoop: boolean;
}

/** A fix up to this far behind the progress is a wobble, and holds it (a quarter of a short loop). */
const BACK_M = 100;

/** How far along the line the commuter has got. Hand it back with the next fix. */
export interface GetOffProgress {
  alongM: number;
  /** Where the commuter was when their way was last measured, WAY_MIN_M or more back. */
  at: LngLat;
  /** On a loop: the commuter's way is known, at boarding or from a step on a move that told it. */
  isWaySettled?: boolean;
  /** On a loop: the stop on alongM's scale, once the commuter has ridden past it. */
  stopAlongM?: number;
  /** On a loop: the progress before a step past the stop, till fixes confirm it or not. */
  shortOfStop?: ShortOfStop;
}

/** Where the commuter was before a step past the stop, while fixes have yet to show them past it. */
interface ShortOfStop extends Pick<GetOffProgress, 'alongM' | 'at'> {
  /** The last fix showed them past it. */
  isPastShown: boolean;
}

export type GetOffStatus =
  | { kind: 'hintuans'; left: number }
  | { kind: 'distance'; metres: number }
  | { kind: 'here' }
  | { kind: 'past' };

/**
 * The progress a fix gives, of the places on the line it could be on (the way out and the way back
 * on one road). The first fix takes the earliest. Once the commuter has moved far enough to tell
 * their way, only places on stretches running that way count, and the nearest. Of those, one up to
 * BACK_M behind holds the progress, so a wobble or a GPS jump back never moves it, nor counts up;
 * else the least step forward on a stretch running their way.
 */
function progressAfter(
  trip: GetOffTrip,
  whole: number,
  fix: LngLat,
  places: readonly LinePlace[],
  previous: GetOffProgress | null,
): GetOffProgress {
  if (!previous)
    return { alongM: Math.min(...places.map((place) => place.alongM), whole), at: fix };
  const moved = metresEastNorth(previous.at, fix);
  const movedM = Math.hypot(moved[0], moved[1]);
  const isWayKnown = movedM >= WAY_MIN_M && movedM <= WAY_MAX_M;
  // The way is measured from a point WAY_MIN_M back, so fixes a few metres apart still tell it.
  const at = movedM >= WAY_MIN_M ? fix : previous.at;
  const backM = trip.isLoop ? Math.min(BACK_M, whole / 4) : BACK_M;
  const stepOf = (alongM: number): number => {
    const diff = alongM - previous.alongM;
    if (!trip.isLoop) return diff;
    const forward = mod(diff, whole);
    return forward > whole - backM ? forward - whole : forward;
  };
  const candidates = places.map((place, i) => ({
    step: stepOf(place.alongM),
    isNearest: i === 0,
    isOurWay: !isWayKnown || place.way[0] * moved[0] + place.way[1] * moved[1] > 0,
  }));
  const held = { alongM: previous.alongM, at };
  const isWobble = ({ step, isNearest, isOurWay }: (typeof candidates)[number]): boolean =>
    (isNearest || isOurWay) && step <= 0 && step >= -backM;
  if (candidates.some(isWobble)) return held;
  const next = Math.min(
    ...candidates.filter(({ step, isOurWay }) => isOurWay && step > 0).map(({ step }) => step),
  );
  return Number.isFinite(next) ? { alongM: previous.alongM + next, at } : held;
}

/**
 * How far the commuter is from their stop (go-here ticket 06): the hintuans left before it, or the
 * metres when the line has none between. The fix counts by its projection onto the line, so one
 * beside the road is on it, and the count never goes back up when a fix wobbles, as `previous`, the
 * progress of the last call, holds it. A loop counts round its tip till two fixes in a row show the
 * commuter has ridden past their stop, then says past (`loopRiddenPast`). Pass the progress back.
 */
export function getOffCountdown(
  trip: GetOffTrip,
  fix: LngLat,
  previous: GetOffProgress | null,
): { status: GetOffStatus; progress: GetOffProgress } {
  const whole = lineLength(trip.line);
  const places = placesNear(trip.line, fix);
  const stepped = progressAfter(trip, whole, fix, places, previous);
  if (whole === 0) {
    // No line to count along: the straight distance to the stop, and no hintuans.
    const metres = haversine(fix, trip.getOffAt);
    const status: GetOffStatus =
      metres <= GET_OFF_HERE_M ? { kind: 'here' } : { kind: 'distance', metres };
    return { status, progress: stepped };
  }
  const loop = loopRiddenPast(trip, { whole, fix, places, stepped }, previous);
  const progress = { ...stepped, ...loop.progress };
  const { countedM } = loop;
  const { stopAlongM } = loop.progress;
  const ahead = (to: LngLat): number => {
    const diff = metresAlong(trip.line, to) - countedM;
    return trip.isLoop ? mod(diff, whole) : diff;
  };
  const aheadM = ahead(trip.getOffAt);
  const remaining = stopAlongM === undefined ? aheadM : stopAlongM - stepped.alongM;
  if (Math.abs(remaining) <= GET_OFF_HERE_M) return { status: { kind: 'here' }, progress };
  // On a loop, at the stop either side of the count, or of the fix while the count holds short of it.
  const isAtStop = (alongM: number): boolean => {
    const toStopM = mod(metresAlong(trip.line, trip.getOffAt) - alongM, whole);
    return Math.min(toStopM, whole - toStopM) <= GET_OFF_HERE_M;
  };
  if (trip.isLoop && stopAlongM === undefined && (isAtStop(countedM) || isAtStop(stepped.alongM)))
    return { status: { kind: 'here' }, progress };
  if (remaining < 0) return { status: { kind: 'past' }, progress };
  const left = trip.hintuans
    .map(ahead)
    .filter((metres) => metres > 0 && metres < remaining - GET_OFF_HERE_M).length;
  const status: GetOffStatus =
    left > 0 ? { kind: 'hintuans', left } : { kind: 'distance', metres: remaining };
  return { status, progress };
}
