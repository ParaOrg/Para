import { useEffect, useRef, useState } from 'react';

import type { RecordingState } from './recording-state';
import { STORAGE_PROBLEM } from '../notices/recorder-problems';
import { isAnothersRide } from '../storage/ride-owner';

/** Between tries: a save the phone refused is asked for again, as nobody is shown it to tap. */
const TRY_AGAIN_MS = 10_000;

/** Another account's ride in hand: none, on its way to being saved, or one the phone will not save. */
export type AnothersRide = 'none' | 'leaving' | 'stuck';

/**
 * Whether the ride in hand was begun by another account than the one signed in now. It is ended and
 * saved for its owner, as it is, and nothing of it is for the person here to see. While the phone
 * will not save it, it stays in hand and is tried again.
 */
export function useAnothersRide(recording: RecordingState, accountId: string | null): AnothersRide {
  const isAnothers = isAnothersRide(recording.current, accountId);
  const { phase } = recording;
  // The ride that was still here at a second try.
  const [triedAgainId, setTriedAgainId] = useState<string | null>(null);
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
    const timer = setInterval(() => {
      setTriedAgainId(latest.current.current?.id ?? null);
      putAway();
    }, TRY_AGAIN_MS);
    return () => clearInterval(timer);
  }, [isAnothers, phase]);
  if (!isAnothers) return 'none';
  const isRefused = recording.problem?.id === STORAGE_PROBLEM.id;
  return isRefused || recording.current?.id === triedAgainId ? 'stuck' : 'leaving';
}
