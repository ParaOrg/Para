import type { RefObject } from 'react';

import type { Fix } from '@/features/routes/model/ride-recording';

import type { Phase } from './recording-state';
import { stoppedRecording } from './recording-transitions';
import { rideLimitAt, type RideLimitStage } from './ride-limit';
import type { NativeFinish } from './use-native-finish';
import { useRideLimit } from './use-ride-limit';
import type { WatchedFix } from '../native-bridge/native-contract';
import type { Recording } from '../storage/recording-schema';

interface RecordingEndOptions {
  phase: Phase;
  current: Recording | null;
  fixes: readonly Fix[];
  currentRef: RefObject<Recording | null>;
  keep: (recording: Recording) => void;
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
  current,
  fixes,
  currentRef,
  keep,
  takeFixes,
  finishNatively,
  failedFixWrites,
  setPhase,
}: RecordingEndOptions): RecordingEnd {
  function finish(asked: number, next: 'paused' | 'form') {
    const at = Math.min(asked, rideLimitAt(currentRef.current?.startedAt ?? asked));
    // In the app it settles after the native log is read.
    finishNatively(
      at,
      (logged) => takeFixes(logged, at),
      () => {
        const recording = currentRef.current;
        if (!recording) return;
        keep(stoppedRecording(recording, at, failedFixWrites()));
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
