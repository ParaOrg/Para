import { useCallback } from 'react';

import type { Phase } from './recording-state';
import { rideLimitAt } from './ride-limit';
import { stopInHand } from './stop-in-hand';
import type { RecordingInHand } from './use-recording-in-hand';

/**
 * Shows a phase. A recording on its way to the Save form already stopped past its limit (paused
 * there by an app that had none, or by the phone while the page was gone) ends at the limit first,
 * or it would save and could never be sent. Stable, so the page's load can call it from an effect.
 */
export function useShowPhase(
  inHand: RecordingInHand,
  setPhase: (phase: Phase) => void,
): (phase: Phase) => void {
  const { currentRef, fixesRef, keep, setFixList } = inHand;
  return useCallback(
    (phase: Phase) => {
      const held = phase === 'form' ? currentRef.current : null;
      if (held?.stoppedAt && held.stoppedAt >= rideLimitAt(held.startedAt)) {
        stopInHand(
          { currentRef, fixesRef, keep, setFixList },
          held.stoppedAt,
          held.failedFixWrites ?? 0,
        );
      }
      setPhase(phase);
    },
    [currentRef, fixesRef, keep, setFixList, setPhase],
  );
}
