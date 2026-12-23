import type { Recording } from './recording-schema';
import { loadRecordings, updateRecording } from './recording-store';
import { ACCOUNT_CONSENT_VERSION } from '../consent/consent-version';

/**
 * The ride with an owner, `accountId` where it has none. Its terms are then at most those of having
 * an account: nobody can say who agreed to later ones, so it never counts as a yes to selling or
 * training.
 */
export function ownedBy(recording: Recording, accountId: string): Recording {
  if (recording.owner !== undefined) return recording;
  const { consentVersion } = recording;
  return {
    ...recording,
    owner: accountId,
    ...(consentVersion !== undefined && {
      consentVersion: Math.min(consentVersion, ACCOUNT_CONSENT_VERSION),
    }),
  };
}

/** Whether the ride is another account's than the one signed in; nobody's yet is not. */
export function isAnothersRide(recording: Recording | null, accountId: string | null): boolean {
  return accountId !== null && recording?.owner !== undefined && recording.owner !== accountId;
}

/**
 * Gives each saved ride with no owner to `accountId`, and answers with every ride as it then is.
 * The one in hand is given its owner where it is held (use-recording-in-hand.ts).
 */
export async function adoptSavedRides(accountId: string): Promise<Recording[]> {
  const unowned = (await loadRecordings()).filter(
    (ride) => ride.status === 'saved' && ride.owner === undefined,
  );
  await Promise.all(
    unowned.map((ride) => updateRecording(ride.id, (stored) => ownedBy(stored, accountId))),
  );
  return loadRecordings();
}
