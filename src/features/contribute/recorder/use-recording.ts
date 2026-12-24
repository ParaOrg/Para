import { useCallback, useState } from 'react';

import type { Phase, RecordingState } from './recording-state';
import { newRecording, resumedRecording } from './recording-transitions';
import { rideLimitAt } from './ride-limit';
import { useHiddenGaps } from './use-hidden-gaps';
import { useLiveFigures } from './use-live-figures';
import { useMarkActions } from './use-mark-actions';
import { useModeSwitch } from './use-mode-switch';
import { useNativeFinish } from './use-native-finish';
import { useRecorderOpening } from './use-recorder-opening';
import { useRecorderProblems } from './use-recorder-problems';
import { useRecordingEnd } from './use-recording-end';
import { useRecordingFixWrites } from './use-recording-fix-writes';
import { useRecordingFixes } from './use-recording-fixes';
import { useRecordingInHand } from './use-recording-in-hand';
import { useRecordingSave } from './use-recording-save';
import { useRideNotice } from './use-ride-notice';
import { useShowPhase } from './use-show-phase';
import { useWakeLock } from './use-wake-lock';
import { keepsRecordingInBackground } from '../native-bridge/native-fixes';
import { useSavedRecordings } from '../storage/use-saved-recordings';

/** The app's ride notification: the web build has none, and drops the hook and its code with it. */
const useRideNoticeInApp: typeof useRideNotice =
  import.meta.env.MODE === 'apk' ? useRideNotice : () => undefined;

/**
 * The page's whole state: what phase it is in, the recording being made and
 * its fixes. Every fix goes to IndexedDB as it arrives; the hook only reads
 * it back on reopen. A saved recording stays in IndexedDB until the
 * contributor deletes it, uploaded or not (use-uploads.ts sends it). A ride started now is made
 * under `consentVersion`, the terms its account has agreed to.
 */
export function useRecording(consentVersion: number): RecordingState {
  const [phase, setPhase] = useState<Phase>('loading');
  const [announcement, setAnnouncement] = useState('');
  const [focusTarget, setFocusTarget] = useState<'heading' | 'pause'>('heading');
  const problems = useRecorderProblems(phase === 'recording');
  const { reportStore, clearStorageProblem, setLocationProblem } = problems;

  // A native log that cannot be read leaves the ride with the fixes the page already holds.
  const reportNativeLog = useCallback((error: unknown) => {
    console.error('The fixes kept by the app could not be imported.', error);
  }, []);

  const inHand = useRecordingInHand(reportStore);
  const { current, fixes, kept, currentRef, fixesRef, keep, hold, setFixList, forget } = inHand;
  const showPhase = useShowPhase(inHand, setPhase);

  const { writeFixes, writeAllFixes, failedFixWrites, resetFixWrites, noteFailedWrites } =
    useRecordingFixWrites(currentRef, keep, reportStore);
  const { isFinishingRef, hasNativeLogProblemRef, finishNatively } = useNativeFinish(
    currentRef,
    fixesRef,
    reportNativeLog,
  );
  const { saved, listSaved, addSaved, deleteSaved } = useSavedRecordings(reportStore);

  useRecorderOpening({
    listSaved,
    hold,
    resetFixWrites,
    hasNativeLogProblemRef,
    reportStore,
    reportNativeLog,
    showOtherTab: problems.showOtherTab,
    clearOtherTab: problems.clearOtherTab,
    setPhase: showPhase,
  });
  const { lastSaved, isSaving, save, cancel } = useRecordingSave({
    currentRef,
    hasNativeLogProblemRef,
    writeAllFixes,
    failedFixWrites,
    noteFailedWrites,
    addSaved,
    forget,
    reportStore,
    reportNativeLog,
    clearStorageProblem,
    setPhase,
  });

  const isRecording = phase === 'recording';
  const isWakeRefused = useWakeLock(isRecording);
  const { figures, restartClock } = useLiveFigures(current, fixes, isRecording);

  const takeFixes = useRecordingFixes({
    isRecording,
    recordingId: current?.id ?? null,
    currentRef,
    fixesRef,
    isFinishingRef,
    writeFixes,
    setFixList,
    setLocationProblem,
  });

  // In the app a hidden page loses nothing: the foreground service goes on and its fixes are kept.
  useHiddenGaps(isRecording && !keepsRecordingInBackground(), currentRef, keep);

  function start() {
    if (problems.refuseIfOtherTab()) return;
    const startedAt = Date.now();
    setFixList([]);
    restartClock(startedAt);
    clearStorageProblem();
    setLocationProblem(null);
    setAnnouncement('');
    setFocusTarget('heading');
    resetFixWrites(0, 0);
    hasNativeLogProblemRef.current = false;
    keep(newRecording(crypto.randomUUID(), startedAt, consentVersion));
    setPhase('recording');
  }

  const { limitStage, finish, finishAtLastFix } = useRecordingEnd({
    phase,
    inHand,
    takeFixes,
    finishNatively,
    failedFixWrites,
    setPhase,
  });
  useRideNoticeInApp({ phase, recording: current, currentRef, keep, finish, setPhase: showPhase });

  const stop = () => finish(Date.now(), 'paused');
  const stopAtLastFix = () => finishAtLastFix('paused');

  function openSave() {
    // Cleared, so the same words are announced again after the next Keep recording.
    setAnnouncement('');
    if (phase === 'recording') finish(Date.now(), 'form');
    else showPhase('form');
  }

  function resume() {
    const recording = currentRef.current;
    if (!recording) return;
    const resumedAt = Date.now();
    // Past its limit it takes no more: what it has goes to the Save form.
    if (resumedAt >= rideLimitAt(recording.startedAt)) {
      if (phase === 'unfinished') finishAtLastFix('form');
      else showPhase('form');
      return;
    }
    const lastFixTime = fixes[fixes.length - 1]?.time ?? null;
    restartClock(resumedAt);
    setLocationProblem(null);
    keep(resumedRecording(recording, resumedAt, lastFixTime, phase === 'unfinished'));
    setPhase('recording');
  }

  function keepRecording() {
    // A save under way has settled the fix writes it waits for; new ones would be dropped.
    if (isSaving()) return;
    if (current && Date.now() >= rideLimitAt(current.startedAt)) return;
    resume();
    setFocusTarget('pause');
    setAnnouncement('Recording again');
  }

  const { mode, switchMode, isSakayAsked, dismissSakayAsk } = useModeSwitch({
    phase,
    current,
    kept,
    currentRef,
    keep,
    announce: setAnnouncement,
  });
  const { markPlace, noteMark, deleteMark } = useMarkActions(
    currentRef,
    keep,
    isSaving,
    setAnnouncement,
  );

  return {
    phase,
    current,
    fixes,
    kept,
    figures,
    mode,
    limitStage,
    lastSaved,
    saved,
    isWakeRefused,
    problem: problems.problem,
    locationProblem: problems.locationProblem,
    announcement,
    start,
    stop,
    stopAtLastFix,
    resume,
    switchMode,
    isSakayAsked,
    dismissSakayAsk,
    markPlace,
    noteMark,
    deleteMark,
    openSave,
    keepRecording,
    focusTarget,
    save,
    cancel,
    deleteSaved,
  };
}
