import { isGoneFromPara, removedMarkOf } from './upload-rules';
import { currentSession } from '../api/account-session';
import { lastWithdrawal, uploadsOf } from '../api/contribution-requests';
import { updateRecording } from '../storage/recording-store';
import { noteSentRides, ridesOf } from '../storage/sent-rides';

type RemovedStatus = Omit<ReturnType<typeof removedMarkOf>, 'at'>;

/**
 * Asks Para which of this phone's uploads by the account signed in it still has, and marks each one
 * gone: an editor deleted it in the studio, and it can be sent again, or its person had their rides
 * deleted, here or on another phone, and it cannot. Answers with those the phone now has as
 * removed, by id.
 */
export async function checkUploads(): Promise<ReadonlyMap<string, RemovedStatus>> {
  const session = await currentSession();
  if (!session) return new Map();
  const { accountId } = session;
  // Read before asking: only what was asked about can be missing from the answer.
  const asked = await ridesOf(accountId);
  const ids = asked.map(({ id }) => id);
  const there = await uploadsOf(session, ids);
  await noteSentRides(accountId, there);
  const gone = asked.filter((recording) => isGoneFromPara(recording, accountId, there));
  const withdrawnAt = gone.length > 0 ? await lastWithdrawal(accountId) : null;
  const marked = new Map<string, RemovedStatus>();
  for (const recording of gone) {
    await updateRecording(recording.id, (stored) => {
      // Only the upload asked about: its person's own deletion meanwhile stands, and so does one
      // sent again from another tab.
      const isAsAsked =
        stored.upload?.state === 'uploaded' && stored.upload.at === recording.upload?.at;
      const upload = isAsAsked ? removedMarkOf(recording, withdrawnAt, Date.now()) : stored.upload;
      if (upload?.state === 'removed') {
        const { state, byEditor, forGood } = upload;
        marked.set(recording.id, {
          state,
          ...(byEditor && { byEditor }),
          ...(forGood && { forGood }),
        });
      }
      return isAsAsked ? { ...stored, upload } : stored;
    });
  }
  return marked;
}
