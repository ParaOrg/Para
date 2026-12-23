import type { Agreement, ConsentChoices } from './agreement';
import { consentStanding, type ConsentRecord } from './consent-rules';

/** What an account can be told about its own consent. */
export type ConsentFacts =
  /** Para has not answered yet, and the phone keeps nothing to go by. */
  | { state: 'unknown' }
  | { state: 'none' }
  /** `at` is when it agreed. */
  | { state: 'agreed'; at: number; choices: ConsentChoices }
  /** `at` is when it withdrew. */
  | { state: 'withdrawn'; at: number };

/**
 * An account's consent by the phone's copy and Para's record, undefined until Para has answered. A
 * yes still on its way to Para is told as it was given; any other by Para's own words for it.
 */
export function consentFactsOf(
  kept: Agreement | null,
  record: ConsentRecord | null | undefined,
  inForce: number,
): ConsentFacts {
  if (consentStanding(kept, record ?? null, inForce).hasAgreed) {
    const isOnItsWay = kept !== null && !kept.isRecorded;
    const { maySell, mayTrain } = (isOnItsWay ? kept : (record ?? kept)) ?? NEITHER;
    const at = isOnItsWay ? kept.agreedAt : (record?.agreedAt ?? kept?.agreedAt ?? null);
    return at === null
      ? { state: 'unknown' }
      : { state: 'agreed', at, choices: { maySell, mayTrain } };
  }
  if (record === undefined) return { state: 'unknown' };
  if (record === null || record.withdrawnAt === null) return { state: 'none' };
  return { state: 'withdrawn', at: record.withdrawnAt };
}

const NEITHER: ConsentChoices = { maySell: false, mayTrain: false };
