import { forgetAgreement, keepAgreement, readAgreement, type Agreement } from './agreement';
import { consentSync, type ConsentRecord } from './consent-rules';
import { sessionOf } from '../api/account-session';
import { fetchConsentRecord, giveConsent } from '../api/consent-requests';
import { withinTime } from '../api/within-time';

/** How long Para has to answer before the page tries again later. */
const LIMIT_MS = 20_000;

/** Changes the phone's copy. Refused, Para's record still stands in for it while the page is open. */
function changeCopy(change: () => void): void {
  try {
    change();
  } catch (error) {
    console.warn('The phone could not change its copy of the consent.', error);
  }
}

const recordedCopy = (
  record: ConsentRecord,
  agreedAt: number,
  afterWithdrawal: number | null,
): Agreement => ({
  agreedAt,
  maySell: record.maySell,
  mayTrain: record.mayTrain,
  isRecorded: true,
  afterWithdrawal,
});

/**
 * Asks Para what `accountId` agreed to, sends it a yes that waited on the phone, and brings the
 * phone's copy in line. Safe to repeat, and to be cut short anywhere: a yes not known to have
 * arrived stays on the phone for the next time. Throws AccountError when Para does not answer.
 */
export function settleConsent(accountId: string, version: number): Promise<ConsentRecord | null> {
  return withinTime(LIMIT_MS, (signal) => settle(accountId, version, signal));
}

async function settle(
  accountId: string,
  version: number,
  signal: AbortSignal,
): Promise<ConsentRecord | null> {
  // Taken once: the read and the yes are this account's, whoever signs in between them.
  const session = await sessionOf(accountId);
  const record = await fetchConsentRecord(session, signal);
  const kept = readAgreement(version, accountId);
  const sync = consentSync(kept, record, version);
  if (sync === 'forget') changeCopy(() => forgetAgreement(version, accountId));
  if (sync === 'adopt' && record) {
    const copy = recordedCopy(record, record.recordedAt, null);
    changeCopy(() => keepAgreement(version, accountId, copy));
  }
  if (kept === null || (sync !== 'give' && sync !== 'give-again')) return record;
  const isAgain = sync === 'give-again';
  const given = await giveConsent(session, version, kept, isAgain, signal);
  // Answered again, or withdrawn in another tab, while this one was on its way: that one is newer.
  if (readAgreement(version, accountId)?.agreedAt === kept.agreedAt) {
    const copy = recordedCopy(given, kept.agreedAt, kept.afterWithdrawal);
    changeCopy(() => keepAgreement(version, accountId, copy));
  }
  return given;
}
