import type { Recording } from './recording-schema';
import { loadRecordings, updateRecording } from './recording-store';
import { claimRides, endRidesClaim, ridesClaimant } from './rides-claim';
import { ACCOUNT_CONSENT_VERSION } from '../consent/consent-version';

/**
 * The account an uploaded ride went to Para under, or null where the phone cannot tell. Every
 * released app that asks for the terms of having an account sends rides from an account only, so a
 * ride under those terms was sent by one: this rests on the app, as Para's database checks no such
 * thing. An older ride may have gone under the phone's anonymous identity, which signing in then
 * gave to an account (`finish_claim`) without the mark on the phone being changed.
 */
function senderOf({ upload, consentVersion }: Recording): string | null {
  if (upload?.state !== 'uploaded' || consentVersion === undefined) return null;
  return consentVersion >= ACCOUNT_CONSENT_VERSION ? upload.by : null;
}

/**
 * The ride with an owner: where it has none, the account that sent it, else `accountId`. Its terms
 * are then at most those of having an account: nobody can say who agreed to later ones, so it never
 * counts as a yes to selling or training.
 */
export function ownedBy(recording: Recording, accountId: string): Recording {
  if (recording.owner !== undefined) return recording;
  const { consentVersion } = recording;
  return {
    ...recording,
    owner: senderOf(recording) ?? accountId,
    ...(consentVersion !== undefined && {
      consentVersion: Math.min(consentVersion, ACCOUNT_CONSENT_VERSION),
    }),
  };
}

/**
 * Whether the ride is `accountId`'s: begun under it, or with no owner written yet and not another
 * account's to be given.
 */
export function isRideOf(recording: Recording, accountId: string): boolean {
  return ownedBy(recording, ridesClaimant() ?? accountId).owner === accountId;
}

/** Whether the ride is another account's than the one signed in; nobody's yet is not. */
export function isAnothersRide(recording: Recording | null, accountId: string | null): boolean {
  return accountId !== null && recording !== null && !isRideOf(recording, accountId);
}

/**
 * Gives each saved ride with no owner to its sender, else to `accountId`, and answers with every
 * ride as it then is. The one in hand is given its owner where it is held (use-recording-in-hand.ts).
 */
export async function adoptSavedRides(accountId: string): Promise<Recording[]> {
  const holder = claimRides(accountId);
  const unowned = (await loadRecordings()).filter(
    (ride) => ride.status === 'saved' && ride.owner === undefined,
  );
  await Promise.all(
    unowned.map((ride) => updateRecording(ride.id, (stored) => ownedBy(stored, holder))),
  );
  const all = await loadRecordings();
  endRidesClaim(all);
  return all;
}

/** Writes the owner the ride in hand was given, on the phone. */
export async function writeRideOwner({ id }: Recording, owner: string): Promise<void> {
  // Changed where it is stored, not written whole: a save under way is never undone.
  await updateRecording(id, (stored) => ownedBy(stored, owner));
  endRidesClaim(await loadRecordings());
}
