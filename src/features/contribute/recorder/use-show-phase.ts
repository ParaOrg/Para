import { useCallback } from 'react';

import type { Phase } from './recording-state';
import { stoppedRecording } from './recording-transitions';
import { fixesWithinRideLimit, rideLimitAt } from './ride-limit';
import type { RecordingInHand } from './use-recording-in-hand';

/**
 * Shows a phase. A recording on its way to the Save form already stopped past its limit (paused
 * there by an app that had none, or by the phone while the page was gone) ends at the limit first,
 * or it would save and could never be sent. Stable, so the page's load can call it from an effect.
 */
export function useShowPhase(
  { currentRef, fixesRef, keep, setFixList }: RecordingInHand,
  setPhase: (phase: Phase) => void,
): (phase: Phase) => void {
  return useCallback(
    (phase: Phase) => {
      const recording = currentRef.current;
      const stoppedAt = recording?.stoppedAt ?? null;
      if (
        phase === 'form' &&
        recording &&
        stoppedAt !== null &&
        stoppedAt >= rideLimitAt(recording.startedAt)
      ) {
        const lostFixes = recording.failedFixWrites ?? 0;
        const ended = stoppedRecording(recording, stoppedAt, lostFixes, fixesRef.current);
        keep(ended);
        setFixList(fixesWithinRideLimit(ended, fixesRef.current));
      }
      setPhase(phase);
    },
    [currentRef, fixesRef, keep, setFixList, setPhase],
  );
}
