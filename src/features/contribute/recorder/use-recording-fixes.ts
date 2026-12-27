import type { RefObject } from 'react';

import type { Fix } from '@/features/routes/model/ride-recording';

import { locationProblem } from './location-problem';
import { takeWatchedFixes } from './recording-fixes';
import { lastFixMomentOf } from './ride-limit';
import { useGeolocationWatch } from './use-geolocation-watch';
import type { RecorderProblems } from './use-recorder-problems';
import type { WatchedFix } from '../native-bridge/native-contract';
import type { Recording } from '../storage/recording-schema';

interface RecordingFixesOptions {
  isRecording: boolean;
  recordingId: string | null;
  currentRef: RefObject<Recording | null>;
  fixesRef: RefObject<Fix[]>;
  /** A Stop is waiting for the app's log: only its own fixes are taken then. */
  isFinishingRef: RefObject<boolean>;
  writeFixes: (recordingId: string, fixes: Fix[]) => void;
  setFixList: (fixes: Fix[]) => void;
  setLocationProblem: RecorderProblems['setLocationProblem'];
}

/** Takes fixes into the recording; `until` is a Stop's time, past which none are taken. */
export type TakeFixes = (watched: WatchedFix[], until?: number) => void;

/** Watches the phone's position while recording, and writes each fix into the ride as it comes. */
export function useRecordingFixes({
  isRecording,
  recordingId,
  currentRef,
  fixesRef,
  isFinishingRef,
  writeFixes,
  setFixList,
  setLocationProblem,
}: RecordingFixesOptions): TakeFixes {
  /**
   * Takes the fixes after the last one held, stored in one write and counted as one step: the app
   * hands over a whole stretch at once when the page wakes from the screen being off. None past
   * the ride's limit, once that has passed.
   */
  function takeFixes(watched: WatchedFix[], until = Infinity) {
    const recording = currentRef.current;
    // Fixes that land after the ride stopped, before the watch lets go.
    if (!recording || recording.status !== 'recording') return;
    if (isFinishingRef.current && until === Infinity) return;
    const lastMoment = Math.min(until, lastFixMomentOf(recording.startedAt, Date.now()));
    const taken = takeWatchedFixes(fixesRef.current, watched, lastMoment);
    if (taken.length === 0) return;
    writeFixes(recording.id, taken);
    setFixList([...fixesRef.current, ...taken]);
    setLocationProblem(null);
  }

  useGeolocationWatch(isRecording, recordingId, {
    onFixes: takeFixes,
    onError: (error) => setLocationProblem(locationProblem(error)),
  });

  return takeFixes;
}
