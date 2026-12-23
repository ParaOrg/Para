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

/**
 * Marks each of `accountId`'s rides on Para as deleted from it, at the account's own word: none is
 * offered to be sent again. They are those sent under it, and those in `listed`, which Para held as
 * its own: a ride sent before signing up keeps the name it went under. The phone keeps its copies,
 * and every list of them reads them again.
 */
export async function markRidesDeleted(
  accountId: string,
  listed: ReadonlySet<string>,
): Promise<void> {
  const deleted = (await loadRecordings()).filter(
    ({ id, owner, upload }) =>
      owner === accountId &&
      upload?.state === 'uploaded' &&
      (upload.by === accountId || listed.has(id)),
  );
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
