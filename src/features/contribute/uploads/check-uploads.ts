import { isGoneFromPara, removedMarkOf } from './upload-rules';
import { currentSession } from '../api/account-session';
import { lastWithdrawal, uploadsOf } from '../api/contribution-requests';
import { updateRecording } from '../storage/recording-store';
import { noteSentRides, ridesOf } from '../storage/sent-rides';

type RemovedStatus = Omit<ReturnType<typeof removedMarkOf>, 'at'>;

/**
 * Asks Para which of this phone's uploads by the account signed in it still has, and marks each one
 * gone: an editor deleted it in the studio, and it can be sent again, or its person had their rides
 * deleted, here or on another phone, and it cannot. Answers with those, by id.
 */
export async function checkUploads(): Promise<ReadonlyMap<string, RemovedStatus>> {
  const askedAt = Date.now();
  const session = await currentSession();
  if (!session) return new Map();
  const { accountId } = session;
  // Only what was asked about can be missing from the answer.
  const asked = await ridesOf(accountId);
  const ids = asked.map(({ id }) => id);
  const there = await uploadsOf(session, ids);
  await noteSentRides(accountId, there);
  const gone = asked.filter((recording) => isGoneFromPara(recording, accountId, there, askedAt));
  const withdrawnAt = gone.length > 0 ? await lastWithdrawal(accountId) : null;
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
