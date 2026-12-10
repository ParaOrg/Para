import { haversine, lineLength, metresAlong, type LngLat } from '@/shared/utils/geo';

import { metresEastNorth, placesNear } from './line-places';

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
/** A move between fixes this long tells the way the commuter goes; a longer gap may turn corners. */
const WAY_MIN_M = 20;
const WAY_MAX_M = 300;

/** How far along the line the commuter has got, and the fix it came from. Hand it back with the next fix. */
export interface GetOffProgress {
  alongM: number;
  at: LngLat;
}

export type GetOffStatus =
  | { kind: 'hintuans'; left: number }
  | { kind: 'distance'; metres: number }
  | { kind: 'here' }
  | { kind: 'past' };

export type Reminder = 'two' | 'next' | 'here';

const mod = (value: number, whole: number): number => ((value % whole) + whole) % whole;

/**
 * The progress a fix gives, of the places on the line it could be on (the way out and the way back
 * on one road). The first fix takes the earliest. Then a place up to BACK_M behind holds the
 * progress, so a wobble never moves it, nor counts up; else the least step forward, on a stretch
 * running the way the commuter moved when the move is short enough to tell.
 */
function progressAfter(
  trip: GetOffTrip,
  whole: number,
  fix: LngLat,
  previous: GetOffProgress | null,
): GetOffProgress {
  const places = placesNear(trip.line, fix);
  if (!previous)
    return { alongM: Math.min(...places.map((place) => place.alongM), whole), at: fix };
  const backM = trip.isLoop ? Math.min(BACK_M, whole / 4) : BACK_M;
  const stepOf = (alongM: number): number => {
    const diff = alongM - previous.alongM;
    if (!trip.isLoop) return diff;
    const forward = mod(diff, whole);
    return forward > whole - backM ? forward - whole : forward;
  };
  const held = { alongM: previous.alongM, at: fix };
  if (places.some((place) => stepOf(place.alongM) <= 0 && stepOf(place.alongM) >= -backM)) {
    return held;
  }
  const moved = metresEastNorth(previous.at, fix);
  const movedM = Math.hypot(moved[0], moved[1]);
  const isWayKnown = movedM >= WAY_MIN_M && movedM <= WAY_MAX_M;
  const next = places
    .filter((place) => !isWayKnown || place.way[0] * moved[0] + place.way[1] * moved[1] > 0)
    .map((place) => ({ place, step: stepOf(place.alongM) }))
    .filter(({ step }) => step > 0)
    .sort((x, y) => x.step - y.step)[0];
  return next ? { alongM: next.place.alongM, at: fix } : held;
}

/**
 * How far the commuter is from their stop (go-here ticket 06): the hintuans left before it, or the
 * metres when the line has none between. The fix counts by its projection onto the line, so one
 * beside the road is on it, and the count never goes back up when a fix wobbles, as `previous`, the
 * progress of the last call, holds it. A loop counts round its tip. Pass the returned progress back.
 */
export function getOffCountdown(
  trip: GetOffTrip,
  fix: LngLat,
  previous: GetOffProgress | null,
): { status: GetOffStatus; progress: GetOffProgress } {
  const whole = lineLength(trip.line);
  const progress = progressAfter(trip, whole, fix, previous);
  if (whole === 0) {
    // No line to count along: the straight distance to the stop, and no hintuans.
    const metres = haversine(fix, trip.getOffAt);
    const status: GetOffStatus =
      metres <= GET_OFF_HERE_M ? { kind: 'here' } : { kind: 'distance', metres };
    return { status, progress };
  }
  const ahead = (to: LngLat): number => {
    const diff = metresAlong(trip.line, to) - progress.alongM;
    return trip.isLoop ? mod(diff, whole) : diff;
  };
  const remaining = ahead(trip.getOffAt);
  if (remaining <= GET_OFF_HERE_M && remaining >= -GET_OFF_HERE_M) {
    return { status: { kind: 'here' }, progress };
  }
  if (trip.isLoop && whole - remaining <= GET_OFF_HERE_M)
    return { status: { kind: 'here' }, progress };
  if (remaining < 0) return { status: { kind: 'past' }, progress };
  const left = trip.hintuans
    .map(ahead)
    .filter((metres) => metres > 0 && metres < remaining - GET_OFF_HERE_M).length;
  const status: GetOffStatus =
    left > 0 ? { kind: 'hintuans', left } : { kind: 'distance', metres: remaining };
  return { status, progress };
}

const ORDER: readonly Reminder[] = ['two', 'next', 'here'];

/** What a status calls for, with no memory of what was said. */
function reminderFor(status: GetOffStatus): Reminder | null {
  if (status.kind === 'here') return 'here';
  if (status.kind === 'hintuans') {
    if (status.left === 2) return 'two';
    return status.left === 1 ? 'next' : null;
  }
  if (status.kind === 'distance' && status.metres <= GET_OFF_NEXT_M) return 'next';
  return null;
}

/**
 * What the reminder says now, or null for nothing: two hintuans to go, then the next one, then
 * here, each once and never an earlier one after a later one. `last` is what it said before.
 */
export function nextReminder(status: GetOffStatus, last: Reminder | null): Reminder | null {
  const now = reminderFor(status);
  if (now === null) return null;
  return last === null || ORDER.indexOf(now) > ORDER.indexOf(last) ? now : null;
}
