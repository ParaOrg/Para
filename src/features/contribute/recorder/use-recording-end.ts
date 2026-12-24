import { useState } from 'react';

import type { Phase } from './recording-state';
import { stoppedRecording } from './recording-transitions';
import {
  STOPPED_AT_LIMIT,
  fixesWithinRideLimit,
  isStoppedAtLimit,
  rideLimitAt,
  type RideLimitStage,
} from './ride-limit';
import type { NativeFinish } from './use-native-finish';
import type { RecordingInHand } from './use-recording-in-hand';
import { useRideLimit } from './use-ride-limit';
import type { WatchedFix } from '../native-bridge/native-contract';

interface RecordingEndOptions {
  phase: Phase;
  inHand: RecordingInHand;
  /** Takes the fixes the app's log held at a Stop. */
  takeFixes: (watched: WatchedFix[], until: number) => void;
  finishNatively: NativeFinish['finishNatively'];
  failedFixWrites: () => number;
  setPhase: (phase: Phase) => void;
  announce: (words: string) => void;
}

export interface RecordingEnd {
  limitStage: RideLimitStage;
  /** Stops the recording at a time, or at its limit when that came first, then shows `next`. */
  finish: (at: number, next: 'paused' | 'form') => void;
  /** Stops it where its last fix left it. */
  finishAtLastFix: (next: 'paused' | 'form') => void;
  /**
   * Asked to go on past its limit, a recording takes no more: what it has goes to the Save form,
   * which says why. False, doing nothing, while it may go on.
   */
  endPastLimit: () => boolean;
}

/** Every way a recording stops: asked for, on the app's notification, or by itself at its limit. */
export function useRecordingEnd({
  phase,
  inHand,
  takeFixes,
  finishNatively,
  failedFixWrites,
  setPhase,
  announce,
}: RecordingEndOptions): RecordingEnd {
  const { current, fixes, currentRef, fixesRef, keep, setFixList } = inHand;
  // The recording last refused a Resume: stopped earlier, its own Stop does not say the limit did it.
  const [refusedId, setRefusedId] = useState<string | null>(null);

  function finish(asked: number, next: 'paused' | 'form') {
    const at = Math.min(asked, rideLimitAt(currentRef.current?.startedAt ?? asked));
    // In the app it settles after the native log is read.
    finishNatively(
      at,
      (logged) => takeFixes(logged, at),
      () => {
        const recording = currentRef.current;
        if (!recording) return;
        const stopped = stoppedRecording(recording, at, failedFixWrites(), fixesRef.current);
        keep(stopped);
        // The phone keeps every one: only the ride in hand ends at its limit.
        setFixList(fixesWithinRideLimit(stopped, fixesRef.current));
        setPhase(next);
      },
    );
  }

  const finishAtLastFix = (next: 'paused' | 'form') =>
    finish(fixes[fixes.length - 1]?.time ?? Date.now(), next);

  const stage = useRideLimit(current?.startedAt ?? null, phase === 'recording', (limitAt) => {
    finish(limitAt, 'form');
    announce(STOPPED_AT_LIMIT);
  });
  const isEnded = current !== null && (isStoppedAtLimit(current) || refusedId === current.id);

  function endPastLimit(): boolean {
    const recording = currentRef.current;
    if (!recording || Date.now() < rideLimitAt(recording.startedAt)) return false;
    setRefusedId(recording.id);
    announce(STOPPED_AT_LIMIT);
    if (phase === 'unfinished') finishAtLastFix('form');
    else setPhase('form');
    return true;
  }

  return { limitStage: isEnded ? 'ended' : stage, finish, finishAtLastFix, endPastLimit };
}
