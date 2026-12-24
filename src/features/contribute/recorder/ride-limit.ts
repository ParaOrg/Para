import type { Fix } from '@/features/routes/model/ride-recording';

import { UPLOAD_LIMITS } from './recording-limits';
import type { Recording } from '../storage/recording-schema';

/*
 * How long one recording may run. The database refuses a longer one whole (UPLOAD_LIMITS.hours,
 * its pauses counted), so the recorder stops there: what is kept can always be sent.
 */

export const RIDE_LIMIT_MS = UPLOAD_LIMITS.hours * 3_600_000;

/** How long before the limit the contributor is warned. */
export const RIDE_WARNING_MS = 30 * 60_000;

/** What the contributor is told when the limit ends a recording, on the Save form and out loud. */
export const STOPPED_AT_LIMIT = 'Stopped at 6 hours';

/**
 * Near: inside the warning. Over: the limit has passed, and the recording can no longer go on.
 * Ended: it is what ended the recording, not the contributor.
 */
export type RideLimitStage = 'clear' | 'near' | 'over' | 'ended';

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

/** The longest silence between two fixes that still shows a ride went on through it. */
const MAX_SILENCE_MS = 5 * 60_000;

/** Whether two moments are a long silence apart, a pause of the contributor's between them left out. */
function isLongSilence({ gaps }: Recording, a: number, b: number): boolean {
  const from = Math.min(a, b);
  const to = Math.max(a, b);
  if (to - from <= MAX_SILENCE_MS) return false;
  const pausedMs = gaps
    .filter(({ reasons }) => reasons.includes('paused'))
    .reduce((sum, gap) => sum + Math.max(0, Math.min(gap.to, to) - Math.max(gap.from, from)), 0);
  return to - from - pausedMs > MAX_SILENCE_MS;
}

/**
 * Whether a recording stopped at its limit is shown by its fixes to have run to it: one after
 * another from its start to its limit, with no long silence but its pauses. Its start, its switches
 * and its flags are timed by the phone's own clock, which may be hours slow and be put right in the
 * middle of a ride: they then look past the limit and are not. A clock put right leaves a hole of
 * those hours in the fixes, or a first fix hours after the start. So does a ride the phone lost for
 * a while: that is not shown either.
 */
function isShownToReachLimit(recording: Recording, fixes: readonly Fix[]): boolean {
  if (!isStoppedAtLimit(recording)) return false;
  const limitAt = rideLimitAt(recording.startedAt);
  let last = recording.startedAt;
  for (const { time } of fixes) {
    if (isLongSilence(recording, last, time)) return false;
    if (time >= limitAt) return true;
    last = time;
  }
  return !isLongSilence(recording, last, limitAt);
}

/**
 * What a recording stopped at its limit holds up to it: a switch, a flag or a gap logged after it
 * (a page that slept through it wakes late) is past the end of the ride. Unchanged when its fixes
 * do not show it ran that long: what only looks late stays.
 */
export function withinRideLimit(recording: Recording, fixes: readonly Fix[]): Recording {
  if (!isShownToReachLimit(recording, fixes)) return recording;
  const limitAt = rideLimitAt(recording.startedAt);
  return {
    ...recording,
    modes: recording.modes.filter(({ time }) => time <= limitAt),
    ...(recording.marks && { marks: recording.marks.filter(({ time }) => time <= limitAt) }),
    gaps: recording.gaps
      .filter(({ from }) => from < limitAt)
      .map((gap) => ({ ...gap, to: Math.min(gap.to, limitAt) })),
  };
}

/** The fixes that belong to a recording: all of them, less those past the limit it was stopped at. */
export function fixesWithinRideLimit(recording: Recording, fixes: readonly Fix[]): Fix[] {
  const isCut = isShownToReachLimit(recording, fixes);
  const limitAt = rideLimitAt(recording.startedAt);
  return fixes.filter(({ time }) => !isCut || time <= limitAt);
}
