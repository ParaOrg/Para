import { forgetAgreement, keepAgreement, readAgreement, type Agreement } from './agreement';
import { consentSync, type ConsentRecord } from './consent-rules';
import { clientOf, fetchConsentRecord, giveConsent } from '../api/consent-requests';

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
export async function settleConsent(
  accountId: string,
  version: number,
): Promise<ConsentRecord | null> {
  const client = await clientOf(accountId);
  const record = await fetchConsentRecord(client, accountId);
  const kept = readAgreement(version, accountId);
  const sync = consentSync(kept, record, version);
  if (sync === 'forget') changeCopy(() => forgetAgreement(version, accountId));
  if (sync === 'adopt' && record) {
    const copy = recordedCopy(record, record.recordedAt, null);
    changeCopy(() => keepAgreement(version, accountId, copy));
  }
  if (kept === null || (sync !== 'give' && sync !== 'give-again')) return record;
  const given = await giveConsent(client, accountId, version, kept, sync === 'give-again');
  // Answered again, or withdrawn in another tab, while this one was on its way: that one is newer.
  if (readAgreement(version, accountId)?.agreedAt === kept.agreedAt) {
    const copy = recordedCopy(given, kept.agreedAt, kept.afterWithdrawal);
    changeCopy(() => keepAgreement(version, accountId, copy));
  }
  return given;
}
