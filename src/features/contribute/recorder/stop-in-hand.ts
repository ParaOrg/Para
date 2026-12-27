import { stoppedRecording } from './recording-transitions';
import { fixesWithinRideLimit } from './ride-limit';
import type { RecordingInHand } from './use-recording-in-hand';

type StoppableInHand = Pick<RecordingInHand, 'currentRef' | 'fixesRef' | 'keep' | 'setFixList'>;

/**
 * Stops the recording in hand at `at`, or at its limit when that came first, and keeps it so on
 * the phone. The fixes past the limit leave the ride in hand only: the phone keeps every one.
 */
export function stopInHand(
  { currentRef, fixesRef, keep, setFixList }: StoppableInHand,
  at: number,
  lostFixes: number,
): void {
  if (!currentRef.current) return;
  const stopped = stoppedRecording(currentRef.current, at, lostFixes, fixesRef.current);
  keep(stopped);
  setFixList(fixesWithinRideLimit(stopped, fixesRef.current));
}
