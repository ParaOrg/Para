import { isGoneFromPara, removedMarkOf } from './upload-rules';
import { lastWithdrawal, uploadsStillThere } from '../api/contribution-requests';
import { loadRecordings, updateRecording } from '../storage/recording-store';
import { noteSentRides } from '../storage/sent-rides';

type RemovedStatus = Omit<ReturnType<typeof removedMarkOf>, 'at'>;

/**
 * Asks Para which uploads it still has of the account signed in, and marks on the phone each one
 * gone: an editor deleted it in the studio, and it can be sent again, or its person had their rides
 * deleted, here or on another phone, and it cannot. Answers with those, by id.
 */
export async function checkUploads(): Promise<ReadonlyMap<string, RemovedStatus>> {
  const askedAt = Date.now();
  const there = await uploadsStillThere();
  if (!there) return new Map();
  await noteSentRides(there.accountId, there.ids);
  const gone = (await loadRecordings()).filter((recording) =>
    isGoneFromPara(recording, there.accountId, there.ids, askedAt),
  );
  const withdrawnAt = gone.length > 0 ? await lastWithdrawal(there.accountId) : null;
  const marked = new Map<string, RemovedStatus>();
  for (const recording of gone) {
    const { at, ...status } = removedMarkOf(recording, withdrawnAt, Date.now());
    await updateRecording(recording.id, (stored) =>
      // Marked meanwhile by its person's own deletion, that word stands.
      stored.upload?.state === 'uploaded' ? { ...stored, upload: { ...status, at } } : stored,
    );
    marked.set(recording.id, status);
  }
  return marked;
}
