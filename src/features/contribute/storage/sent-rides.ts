import type { Recording } from './recording-schema';
import { loadRecordings, updateRecording } from './recording-store';
import { isAnothersRide } from './ride-owner';
import { tellSavedRecordingsChanged } from './saved-recordings-channel';

/*
 * An account's own rides on this phone, as its withdrawal needs them. Another account's, on a
 * shared phone, are never counted nor changed here.
 */

/**
 * Whether `accountId` has a ride open on this phone, in any tab: still being made, or not saved yet.
 * Storage that cannot be read shows no ride to wait for, and a withdrawal must not be held by it.
 */
export async function hasOpenRideOf(accountId: string): Promise<boolean> {
  try {
    const all = await loadRecordings();
    return all.some((ride) => ride.status !== 'saved' && !isAnothersRide(ride, accountId));
  } catch (error) {
    console.warn('The stored recordings could not be read for one still open.', error);
    return false;
  }
}

type Upload = Recording['upload'];

const isDeletedForGood = (upload: Upload): boolean =>
  upload?.state === 'removed' && upload.forGood === true;

const isSentBy = (upload: Upload, accountId: string): boolean =>
  upload?.state === 'uploaded' && upload.by === accountId;

/** The rides on this phone that Para may hold as `accountId`'s: made under it, or sent by it. */
export async function ridesOf(accountId: string): Promise<Recording[]> {
  const all = await loadRecordings();
  return all.filter(({ owner, upload }) => owner === accountId || isSentBy(upload, accountId));
}

/**
 * Notes that `accountId` sent each of its rides Para lists in `listed` as its own, where the phone
 * does not say so: one sent before signing up keeps the name it went under, and one whose answer
 * was lost says nothing. Only so can the phone tell, once such a ride is listed no more, that it is
 * gone: one Para never listed may still be there, under that earlier name.
 */
export async function noteSentRides(accountId: string, listed: ReadonlySet<string>): Promise<void> {
  const isUnknown = ({ upload }: Recording) =>
    !isSentBy(upload, accountId) && !isDeletedForGood(upload);
  const unknown = (await loadRecordings()).filter(
    (ride) => ride.owner === accountId && listed.has(ride.id) && isUnknown(ride),
  );
  if (unknown.length === 0) return;
  await Promise.all(
    unknown.map(({ id }) =>
      updateRecording(id, (stored) => {
        // Deleted since Para listed it, that stands.
        if (!isUnknown(stored)) return stored;
        const at = stored.upload?.at ?? stored.savedAt ?? Date.now();
        return { ...stored, upload: { state: 'uploaded', at, by: accountId } };
      }),
    ),
  );
  tellSavedRecordingsChanged();
}

/**
 * Marks each ride `accountId` sent as deleted from Para, at the account's own word: none is sent
 * again. The phone keeps its copies, and every list of them reads them again.
 */
export async function markRidesDeleted(accountId: string): Promise<void> {
  const deleted = (await loadRecordings()).filter(({ upload }) => isSentBy(upload, accountId));
  await Promise.all(
    deleted.map((ride) =>
      updateRecording(ride.id, (stored) => ({
        ...stored,
        upload: { state: 'removed', at: Date.now(), forGood: true },
      })),
    ),
  );
  tellSavedRecordingsChanged();
}
