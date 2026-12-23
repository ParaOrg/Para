import type { UploadGate, UploadStatus } from './upload-state';
import { isEarlierRecording } from '../consent/consent-version';
import type { Recording } from '../storage/recording-schema';

/**
 * Whether this recording may leave the phone: only for the account it was made under, while that
 * one is signed in and has agreed to the terms in force, once Para holds that agreement.
 */
export function maySend(
  { owner }: Pick<Recording, 'owner'>,
  gate: Omit<UploadGate, 'earlier'>,
): boolean {
  const isOwners = owner !== undefined && owner === gate.accountId;
  return isOwners && gate.isSignedIn && gate.hasAgreed && gate.isAgreementRecorded;
}

/**
 * Where an upload stands for the person, by the `status` it would have with its account's consent:
 * one not on Para yet waits for that first, whatever came of a send before.
 */
export function statusUnderConsent(status: UploadStatus, gate: UploadGate): UploadStatus {
  // One on its way as the consent went is told by what comes of it.
  if (!gate.isSignedIn || status.state === 'uploading') return status;
  if (gate.hasAgreed) {
    const isPending = !gate.isAgreementRecorded && isWaitingToGo(status);
    return isPending ? { state: 'waiting', isAgreementPending: true } : status;
  }
  if (isNotSent(status)) return { state: 'held', needsConsent: true };
  return status.state === 'removed' ? { ...status, needsConsent: true } : status;
}

/** Whether this recording needs no asking to be sent, once it may be. */
const goesUnasked = (recording: Recording, gate: UploadGate): boolean =>
  !isEarlierRecording(recording.consentVersion) || gate.earlier === 'send';

/** Whether this recording is sent without being asked for. */
export function isSentOnItsOwn(recording: Recording, gate: UploadGate): boolean {
  return maySend(recording, gate) && goesUnasked(recording, gate);
}

/** Whether this visit's status, if there is one, may pass by itself: it is tried again. */
export function isTriedAgain(status: UploadStatus | undefined): boolean {
  return status?.state === 'waiting' || (status?.state === 'failed' && status.willRetry);
}

/** Where a recording's upload stands by what the phone keeps, before anything this visit did. */
export function storedUploadStatus(
  recording: Recording,
  isAvailable: boolean,
  gate: UploadGate,
): UploadStatus {
  if (recording.upload?.state === 'uploaded') return { ...recording.upload };
  if (recording.upload?.state === 'removed') {
    const { byEditor, forGood } = recording.upload;
    return { state: 'removed', byEditor: byEditor === true, ...(forGood && { forGood }) };
  }
  if (!isAvailable) return { state: 'unavailable' };
  // An agreement still on its way to Para goes by itself, and the ride after it.
  return gate.isSignedIn && gate.hasAgreed && goesUnasked(recording, gate)
    ? { state: 'waiting' }
    : { state: 'held' };
}

/** Whether its person had Para delete it, which stands over whatever this visit saw of its upload. */
export const isDeletedForGood = ({ upload }: Pick<Recording, 'upload'>): boolean =>
  upload?.state === 'removed' && upload.forGood === true;

/** Whether an upload still has to go: not sent yet, being sent, or failed. */
export function isWaitingToGo(status: UploadStatus): boolean {
  const { state } = status;
  return state === 'waiting' || state === 'checking' || state === 'uploading' || state === 'failed';
}

/**
 * Whether a saved recording has not reached Para: one still to go, and one held back until its
 * person agrees or sends it. Logging out leaves these behind on the phone, unsent.
 */
export function isNotSent(status: UploadStatus): boolean {
  return isWaitingToGo(status) || status.state === 'held';
}

/**
 * Whether an upload this identity made is gone from Para: `there` holds the ids Para still has.
 * The recording is as the phone had it before Para was asked, so one that arrived since is not told
 * as gone. Never by the time it was sent: a phone's clock may have been put back.
 */
export function isGoneFromPara(
  recording: Recording,
  identity: string,
  there: ReadonlySet<string>,
): boolean {
  const mark = recording.upload;
  return mark?.state === 'uploaded' && mark.by === identity && !there.has(recording.id);
}

type RemovedMark = Extract<Recording['upload'], { state: 'removed' }>;

/** How far a phone's clock may run ahead of Para's, when the two are compared. */
const CLOCK_SLACK_MS = 5 * 60_000;

/**
 * The mark of an upload gone from Para, seen at `now`. One sent before its account last withdrew,
 * at `withdrawnAt`, is told as its person's own deletion: a withdrawn ride stays out for good,
 * whoever deleted it. Any other was an editor's.
 */
export function removedMarkOf(
  { upload }: Pick<Recording, 'upload'>,
  withdrawnAt: number | null,
  now: number,
): RemovedMark {
  const isWithdrawn =
    withdrawnAt !== null && upload !== undefined && upload.at <= withdrawnAt + CLOCK_SLACK_MS;
  return { state: 'removed', at: now, ...(isWithdrawn ? { forGood: true } : { byEditor: true }) };
}
