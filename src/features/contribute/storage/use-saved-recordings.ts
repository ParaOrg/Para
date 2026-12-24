import { useCallback, useEffect, useRef, useState } from 'react';

import type { Recording } from './recording-schema';
import { deleteRecording, loadRecordings } from './recording-store';
import { adoptSavedRides } from './ride-owner';
import { SAVED_CHANNEL, tellSavedRecordingsChanged } from './saved-recordings-channel';
import { useWhenBack } from '../common/use-when-back';

const savedOnly = (all: readonly Recording[]) => all.filter((r) => r.status === 'saved');

export interface SavedRecordings {
  /** Every recording saved on this phone, newest first. */
  saved: readonly Recording[];
  /** Lists the saved ones among every recording the phone holds. */
  listSaved: (all: readonly Recording[]) => void;
  /** Puts a recording just saved at the top of the list, and tells the other tabs. */
  addSaved: (recording: Recording) => void;
  /** Deletes a saved recording and its fixes from this phone. */
  deleteSaved: (recording: Recording) => void;
}

/**
 * The recordings saved on this phone, kept in step with its other tabs, and read again whenever
 * anything (a delete of the account) says they changed. Those kept before rides had an owner are
 * given to the account that sent them, else to `accountId`, the account signed in, or to the first
 * that signs in; refused by the phone, that is tried again as the page comes back to the front.
 */
export function useSavedRecordings(
  reportStore: (error: unknown) => void,
  accountId: string | null,
): SavedRecordings {
  const [saved, setSaved] = useState<Recording[]>([]);

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const channel = new BroadcastChannel(SAVED_CHANNEL);
    channel.onmessage = () => {
      loadRecordings()
        .then((all) => setSaved(savedOnly(all)))
        .catch(reportStore);
    };
    return () => channel.close();
  }, [reportStore]);

  const hasUnowned = saved.some((recording) => recording.owner === undefined);
  const adopt = useCallback(
    (owner: string) => {
      adoptSavedRides(owner)
        .then((all) => {
          setSaved(savedOnly(all));
          tellSavedRecordingsChanged();
        })
        .catch(reportStore);
    },
    [reportStore],
  );
  const lastAccountRef = useRef<string | null>(null);
  useEffect(() => {
    if (accountId === null) return;
    // Another person's turn on this phone: read again, with what became of the last one's uploads.
    const isNextAccount = lastAccountRef.current !== null && lastAccountRef.current !== accountId;
    lastAccountRef.current = accountId;
    if (hasUnowned || isNextAccount) adopt(accountId);
  }, [accountId, hasUnowned, adopt]);
  useWhenBack(hasUnowned, () => {
    if (accountId !== null) adopt(accountId);
  });

  function addSaved(recording: Recording) {
    setSaved((list) => [recording, ...list.filter((r) => r.id !== recording.id)]);
    tellSavedRecordingsChanged();
  }

  function deleteSaved(recording: Recording) {
    deleteRecording(recording.id)
      .then(() => {
        setSaved((list) => list.filter((r) => r.id !== recording.id));
        tellSavedRecordingsChanged();
      })
      .catch(reportStore);
  }

  // Stable, so the page's load can call it from an effect.
  const listSaved = useCallback((all: readonly Recording[]) => setSaved(savedOnly(all)), []);

  return { saved, listSaved, addSaved, deleteSaved };
}
