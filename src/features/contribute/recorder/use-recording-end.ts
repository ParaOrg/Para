import type { Phase } from './recording-state';
import { stoppedRecording } from './recording-transitions';
import { fixesWithinRideLimit, rideLimitAt, type RideLimitStage } from './ride-limit';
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
}

export interface RecordingEnd {
  limitStage: RideLimitStage;
  /** Stops the recording at a time, or at its limit when that came first, then shows `next`. */
  finish: (at: number, next: 'paused' | 'form') => void;
  /** Stops it where its last fix left it. */
  finishAtLastFix: (next: 'paused' | 'form') => void;
}

/** Every way a recording stops: asked for, on the app's notification, or by itself at its limit. */
export function useRecordingEnd({
  phase,
  inHand,
  takeFixes,
  finishNatively,
  failedFixWrites,
  setPhase,
}: RecordingEndOptions): RecordingEnd {
  const { current, fixes, currentRef, fixesRef, keep, setFixList } = inHand;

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

  const limitStage = useRideLimit(current?.startedAt ?? null, phase === 'recording', (limitAt) =>
    finish(limitAt, 'form'),
  );

  return {
    limitStage,
    finish,
    finishAtLastFix: (next) => finish(fixes[fixes.length - 1]?.time ?? Date.now(), next),
  };
}
