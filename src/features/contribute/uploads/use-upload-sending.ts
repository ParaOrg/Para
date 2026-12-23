import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';

import { loadSendRecording } from './load-send-recording';
import type { SendRecordingEvents } from './send-recording';
import {
  isDeletedForGood,
  isSentOnItsOwn,
  isTriedAgain,
  maySend,
  statusUnderConsent,
  storedUploadStatus,
} from './upload-rules';
import type { UploadGate, UploadStatus } from './upload-state';
import { useWhenBack } from '../common/use-when-back';
import type { Recording } from '../storage/recording-schema';

interface UploadSendingOptions {
  saved: readonly Recording[];
  gate: UploadGate;
  isAvailable: boolean;
  events: SendRecordingEvents;
}

export interface UploadSending {
  statusOf: (recording: Recording) => UploadStatus;
  /** Sends one, or has it wait, asked for, until it may go. */
  send: (recording: Recording) => Promise<void>;
  /** Sends every recording waiting on the person check. */
  sendChecking: () => void;
  /** The saved list as the window's events read it. */
  savedRef: RefObject<readonly Recording[]>;
  /** Whether a recording is being sent, or has a status from this visit. */
  isBusy: (recordingId: string) => boolean;
  setStatus: (recordingId: string, status: UploadStatus) => void;
}

/**
 * Sends saved recordings to Para: each on its own once the list holds it, and one that failed for
 * a reason that passes again when the phone comes back online or to the front.
 */
export function useUploadSending({
  saved,
  gate,
  isAvailable,
  events,
}: UploadSendingOptions): UploadSending {
  const [overlay, setOverlay] = useState<Record<string, UploadStatus>>({});
  const inFlight = useRef(new Set<string>());
  const savedRef = useRef(saved);
  const gateRef = useRef(gate);
  const overlayRef = useRef(overlay);

  const setStatus = useCallback((id: string, status: UploadStatus) => {
    overlayRef.current = { ...overlayRef.current, [id]: status };
    setOverlay(overlayRef.current);
  }, []);

  const isBusy = useCallback(
    (id: string) => inFlight.current.has(id) || overlayRef.current[id] !== undefined,
    [],
  );

  function statusOf(recording: Recording): UploadStatus {
    const seen = isDeletedForGood(recording) ? undefined : overlay[recording.id];
    const status = seen ?? storedUploadStatus(recording, isAvailable, gate);
    return statusUnderConsent(status, gate);
  }

  async function send(recording: Recording) {
    if (inFlight.current.has(recording.id)) return;
    // Nothing leaves the phone before its account agreed to the terms in force, whoever asks.
    if (!maySend(recording, gateRef.current)) {
      setStatus(recording.id, { state: 'waiting' });
      return;
    }
    inFlight.current.add(recording.id);
    setStatus(recording.id, { state: 'uploading' });
    try {
      const { sendRecording } = await loadSendRecording();
      setStatus(recording.id, await sendRecording(recording, events));
    } catch (error) {
      // Its code could not be fetched: no signal, so it waits for it.
      console.warn('The code that sends a recording did not load.', error);
      setStatus(recording.id, { state: 'waiting' });
    } finally {
      inFlight.current.delete(recording.id);
    }
  }

  function sendChecking() {
    for (const recording of savedRef.current) {
      if (overlayRef.current[recording.id]?.state === 'checking') void send(recording);
    }
  }

  // The list and the overlay as the window's events read them.
  useEffect(() => {
    savedRef.current = saved;
  }, [saved]);

  const { accountId, isSignedIn, hasAgreed, isAgreementRecorded, earlier } = gate;
  useEffect(() => {
    gateRef.current = { accountId, isSignedIn, hasAgreed, isAgreementRecorded, earlier };
  }, [accountId, isSignedIn, hasAgreed, isAgreementRecorded, earlier]);

  // A recording not tried yet is sent as soon as the list holds it: the page opened, or one was
  // just saved, or what it waited for (consent, the answer about earlier ones) came.
  useEffect(() => {
    if (!isAvailable) return;
    for (const recording of saved) {
      const shown = overlayRef.current[recording.id];
      const mayGo = shown
        ? shown.state === 'waiting' && maySend(recording, gate)
        : recording.upload === undefined && isSentOnItsOwn(recording, gate);
      if (mayGo) void send(recording);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- send reads only refs and setters
  }, [saved, isAvailable, accountId, isSignedIn, hasAgreed, isAgreementRecorded, earlier]);

  // One that failed for want of signal (or the day's limit, or Para not taking uploads) is tried
  // again when the phone comes back online or the page comes back to the front.
  useWhenBack(isAvailable, () => {
    for (const recording of savedRef.current) {
      if (isTriedAgain(overlayRef.current[recording.id])) void send(recording);
    }
  });

  return { statusOf, send, sendChecking, savedRef, isBusy, setStatus };
}
