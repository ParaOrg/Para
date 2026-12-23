import { useEffect, useRef } from 'react';

import type { RecordingState } from './recording-state';
import { isAnothersRide } from '../storage/ride-owner';

/** Between tries: a save the phone refused is asked for again, as nobody is shown it to tap. */
const TRY_AGAIN_MS = 10_000;

/**
 * Whether the ride in hand was begun by another account than the one signed in now. It is ended and
 * saved for its owner, as it is, and nothing of it is for the person here to see.
 */
export function useAnothersRide(recording: RecordingState, accountId: string | null): boolean {
  const isAnothers = isAnothersRide(recording.current, accountId);
  const { phase } = recording;
  const latest = useRef(recording);
  useEffect(() => {
    latest.current = recording;
  });
  useEffect(() => {
    if (!isAnothers) return;
    const putAway = () => {
      const { openSave, stopAtLastFix, save } = latest.current;
      if (phase === 'recording') openSave();
      else if (phase === 'unfinished') stopAtLastFix();
      else if (phase === 'paused' || phase === 'form') save(null);
    };
    putAway();
    const timer = setInterval(putAway, TRY_AGAIN_MS);
    return () => clearInterval(timer);
  }, [isAnothers, phase]);
  return isAnothers;
}
