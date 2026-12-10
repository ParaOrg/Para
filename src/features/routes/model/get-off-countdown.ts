import { lineLength, metresAlong, type LngLat } from '@/shared/utils/geo';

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

/** How far along the line the commuter has got. Hand it back with the next fix. */
export interface GetOffProgress {
  alongM: number;
  stopPassed?: boolean;
  stopSide?: 'before' | 'after';
}

export type GetOffStatus =
  | { kind: 'hintuans'; left: number }
  | { kind: 'distance'; metres: number }
  | { kind: 'here' }
  | { kind: 'past' };

export type Reminder = 'two' | 'next' | 'here';

const mod = (value: number, whole: number): number => ((value % whole) + whole) % whole;

/** The progress a fix gives: its projection onto the line, never behind where the commuter had got. */
function progressAfter(
  trip: GetOffTrip,
  whole: number,
  fix: LngLat,
  previous: GetOffProgress | null,
): GetOffProgress {
  const fixM = metresAlong(trip.line, fix);
  if (!previous) return { alongM: fixM };
  if (!trip.isLoop) return { alongM: Math.max(previous.alongM, fixM) };
  // On a loop a fix less than half the way round ahead is forward, and anything else is a wobble.
  return mod(fixM - previous.alongM, whole) <= whole / 2 ? { alongM: fixM } : previous;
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
  if (whole === 0) return { status: { kind: 'here' }, progress: { alongM: 0 } };
  const progress = progressAfter(trip, whole, fix, previous);
  const ahead = (to: LngLat): number => {
    const diff = metresAlong(trip.line, to) - progress.alongM;
    return trip.isLoop ? mod(diff, whole) : diff;
  };
  const remaining = ahead(trip.getOffAt);
  const behind = trip.isLoop ? whole - remaining : 0;
  const previousRemaining =
    trip.isLoop && previous
      ? mod(metresAlong(trip.line, trip.getOffAt) - previous.alongM, whole)
      : null;
  const movement =
    trip.isLoop && previous ? mod(progress.alongM - previous.alongM, whole) : 0;
  const movedForward = movement > 0 && movement <= whole / 2;
  const passedStop =
    trip.isLoop &&
    (previous?.stopPassed === true ||
      (movedForward &&
        behind > GET_OFF_HERE_M &&
        ((previousRemaining !== null && previousRemaining <= movement) ||
          previous?.stopSide === 'after')));
  const stopSide =
    trip.isLoop && remaining <= GET_OFF_HERE_M
      ? 'before'
      : trip.isLoop && behind <= GET_OFF_HERE_M
        ? 'after'
        : undefined;
  const nextProgress: GetOffProgress = trip.isLoop
    ? { ...progress, stopPassed: passedStop, stopSide }
    : progress;
  if (passedStop) return { status: { kind: 'past' }, progress: nextProgress };
  if (remaining <= GET_OFF_HERE_M && remaining >= -GET_OFF_HERE_M) {
    return { status: { kind: 'here' }, progress: nextProgress };
  }
  if (trip.isLoop && whole - remaining <= GET_OFF_HERE_M)
    return { status: { kind: 'here' }, progress: nextProgress };
  if (remaining < 0) return { status: { kind: 'past' }, progress: nextProgress };
  const left = trip.hintuans
    .map(ahead)
    .filter((metres) => metres > 0 && metres < remaining - GET_OFF_HERE_M).length;
  const status: GetOffStatus =
    left > 0 ? { kind: 'hintuans', left } : { kind: 'distance', metres: remaining };
  return { status, progress: nextProgress };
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
