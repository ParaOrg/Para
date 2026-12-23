import type { ConsentChoices } from './agreement';
import type { ConsentRecord } from './consent-rules';
import { CONSENT_VERSION } from './consent-version';
import { inTurn } from './in-turn';
import { LIMIT_MS, followRecord, settle } from './settle-consent';
import { sessionOf, type AccountSession } from '../api/account-session';
import {
  deleteMyRides,
  setConsentChoices,
  withdrawConsent as askToWithdraw,
} from '../api/consent-requests';
import { uploadsOf } from '../api/contribution-requests';
import { withinTime } from '../api/within-time';
import { hasOpenRideOf, markRidesDeleted } from '../storage/sent-rides';

/**
 * Why a change to the consent was not even asked of Para, so nothing changed:
 * - `ride-open`: a ride of this account is still being made, or not saved yet, on this phone.
 * - `offline`: the phone has no connection.
 */
type NotAskedReason = 'ride-open' | 'offline';

export class ConsentNotAskedError extends Error {
  readonly reason: NotAskedReason;
  constructor(reason: NotAskedReason) {
    super(`The consent was not changed: ${reason}.`);
    this.name = 'ConsentNotAskedError';
    this.reason = reason;
  }
}

/**
 * One change, in its turn, once the phone has a connection to ask it over. It is made with
 * `accountId`'s own session, or not at all when another person is signed in by its turn.
 */
function changeOnPara<T>(
  accountId: string,
  change: (session: AccountSession, signal: AbortSignal) => Promise<T>,
): Promise<T> {
  // Known offline, nothing is sent; asked and unanswered, nobody can say whether Para took it.
  if (!navigator.onLine) return Promise.reject(new ConsentNotAskedError('offline'));
  return inTurn(accountId, () =>
    withinTime(LIMIT_MS, async (signal) => {
      const session = await sessionOf(accountId);
      // Too late to have been waited for: nothing is asked of Para after the page said it failed.
      signal.throwIfAborted();
      return change(session, signal);
    }),
  );
}

/** The rides Para holds as the account's own, asked before it deletes them; none known on no answer. */
async function listSentRides(session: AccountSession): Promise<ReadonlySet<string>> {
  try {
    return await uploadsOf(session);
  } catch (error) {
    console.warn('The rides on Para could not be listed before they were deleted.', error);
    return new Set();
  }
}

/**
 * Marks the rides Para deleted on the phone. What it could not mark, the phone finds out the next
 * time it asks which uploads are still there.
 */
async function markDeleted(accountId: string, listed: ReadonlySet<string>): Promise<void> {
  try {
    await markRidesDeleted(accountId, listed);
  } catch (error) {
    console.warn('The phone could not mark the rides that were deleted from Para.', error);
  }
}

/**
 * Withdraws `accountId`'s consent, and deletes the rides it sent if asked. It sends nothing and
 * deletes nothing on the phone: rides not sent yet stay there, waiting for a new yes. Safe to
 * repeat. Throws AccountError when Para does not answer, ConsentNotAskedError before asking it.
 */
export async function withdrawConsent(
  accountId: string,
  shouldDeleteRides: boolean,
): Promise<ConsentRecord> {
  if (await hasOpenRideOf(accountId)) throw new ConsentNotAskedError('ride-open');
  let listed: ReadonlySet<string> = new Set();
  const record = await changeOnPara(accountId, async (session, signal) => {
    if (shouldDeleteRides) listed = await listSentRides(session);
    signal.throwIfAborted();
    return askToWithdraw(session, shouldDeleteRides, signal);
  });
  followRecord(accountId, CONSENT_VERSION, record);
  if (shouldDeleteRides) await markDeleted(accountId, listed);
  return record;
}

/** Deletes every ride `accountId` sent. Safe to repeat. Throws as withdrawConsent does. */
export async function deleteSentRides(accountId: string): Promise<void> {
  const listed = await changeOnPara(accountId, async (session, signal) => {
    const rides = await listSentRides(session);
    signal.throwIfAborted();
    await deleteMyRides(session, signal);
    return rides;
  });
  await markDeleted(accountId, listed);
}

/** Changes the two free choices, a yes still waiting on the phone first. Throws as the others do. */
export async function changeChoices(
  accountId: string,
  choices: ConsentChoices,
): Promise<ConsentRecord> {
  const record = await changeOnPara(accountId, async (session, signal) => {
    const standing = await settle(accountId, CONSENT_VERSION, signal);
    // Withdrawn meanwhile on another phone: that is the answer to show, and there is no choice left.
    if (standing !== null && standing.withdrawnAt !== null) return standing;
    return setConsentChoices(session, choices, signal);
  });
  followRecord(accountId, CONSENT_VERSION, record);
  return record;
}
