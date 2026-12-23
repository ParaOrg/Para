import { useEffect, type RefObject } from 'react';

import { isGoneFromPara, removedMarkOf } from './upload-rules';
import type { UploadStatus } from './upload-state';
import { loadContributionRequests } from '../api/load-contribution-requests';
import type { Recording } from '../storage/recording-schema';
import { updateRecording } from '../storage/recording-store';

interface UploadsStillThereOptions {
  /** Whether to ask: uploads are available, an account is signed in, and something was uploaded. */
  shouldAsk: boolean;
  savedRef: RefObject<readonly Recording[]>;
  /** Whether a recording is being sent, or has a status from this visit. */
  isBusy: (recordingId: string) => boolean;
  setStatus: (recordingId: string, status: UploadStatus) => void;
}

/**
 * Which of this phone's uploads are gone from Para, each marked removed on the phone: an editor
 * deleted it in the studio, and it can be sent again, or its person had their rides deleted, here or
 * on another phone, and it cannot.
 */
export function useUploadsStillThere({
  shouldAsk,
  savedRef,
  isBusy,
  setStatus,
}: UploadsStillThereOptions): void {
  useEffect(() => {
    if (!shouldAsk) return;
    let isCurrent = true;
    const settle = async () => {
      const { currentIdentity, uploadsStillThere, lastWithdrawal } =
        await loadContributionRequests();
      const id = await currentIdentity();
      if (!isCurrent || !id) return;
      const there = await uploadsStillThere();
      const gone = savedRef.current.filter(
        (recording) => isGoneFromPara(recording, id, there) && !isBusy(recording.id),
      );
      const withdrawnAt = gone.length > 0 ? await lastWithdrawal(id) : null;
      for (const recording of gone) {
        const upload = removedMarkOf(recording, withdrawnAt, Date.now());
        await updateRecording(recording.id, (stored) => ({ ...stored, upload }));
        if (isCurrent) setStatus(recording.id, upload);
      }
    };
    // With no signal the list stays as this phone last knew it.
    settle().catch((error: unknown) =>
      console.warn('The phone could not check its uploads.', error),
    );
    return () => {
      isCurrent = false;
    };
  }, [shouldAsk, savedRef, isBusy, setStatus]);
}
