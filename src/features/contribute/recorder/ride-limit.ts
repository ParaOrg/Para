import { UPLOAD_LIMITS } from './recording-limits';
import type { Recording } from '../storage/recording-schema';

/*
 * How long one recording may run. The database refuses a longer one whole (UPLOAD_LIMITS.hours,
 * its pauses counted), so the recorder stops there: what is kept can always be sent.
 */

export const RIDE_LIMIT_MS = UPLOAD_LIMITS.hours * 3_600_000;

/** How long before the limit the contributor is warned. */
export const RIDE_WARNING_MS = 30 * 60_000;

/** Near: inside the warning. Over: the limit has passed, and the recording can no longer go on. */
export type RideLimitStage = 'clear' | 'near' | 'over';

/** The moment past which a recording begun at `startedAt` takes nothing. */
export const rideLimitAt = (startedAt: number): number => startedAt + RIDE_LIMIT_MS;

/**
 * The latest a fix may be and still belong to a ride that is running: any, until the phone's own
 * clock passes the limit. A fix is timed by the GPS, so a phone whose clock is hours slow would
 * otherwise throw away a ride it is in the middle of.
 */
export const lastFixMomentOf = (startedAt: number, now: number): number =>
  now >= rideLimitAt(startedAt) ? rideLimitAt(startedAt) : Infinity;

export function rideLimitStage(startedAt: number, now: number): RideLimitStage {
  const limitAt = rideLimitAt(startedAt);
  if (now >= limitAt) return 'over';
  return now >= limitAt - RIDE_WARNING_MS ? 'near' : 'clear';
}

/** Whether the recording was stopped by the limit, not by the contributor. */
export const isStoppedAtLimit = ({ startedAt, stoppedAt }: Recording): boolean =>
  stoppedAt === rideLimitAt(startedAt);

/**
 * What the recording holds up to its limit: a switch, a flag or a gap logged after it (a page that
 * slept through it wakes late) is past the end of the ride. Unchanged when there is none.
 */
export function withinRideLimit(recording: Recording): Recording {
  const limitAt = rideLimitAt(recording.startedAt);
  const isPast =
    recording.modes.some(({ time }) => time > limitAt) ||
    recording.marks?.some(({ time }) => time > limitAt) ||
    recording.gaps.some(({ to }) => to > limitAt);
  if (!isPast) return recording;
  return {
    ...recording,
    modes: recording.modes.filter(({ time }) => time <= limitAt),
    ...(recording.marks && { marks: recording.marks.filter(({ time }) => time <= limitAt) }),
    gaps: recording.gaps
      .filter(({ from }) => from < limitAt)
      .map((gap) => ({ ...gap, to: Math.min(gap.to, limitAt) })),
  };
}
