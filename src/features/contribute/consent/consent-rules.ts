import type { Agreement } from './agreement';

/**
 * What Para holds of an account's consent: its last answer, which is the truth. The phone's own copy
 * (agreement.ts) stands in with no signal, and is how an answer waits to be sent.
 */
export interface ConsentRecord {
  /** Grows with each answer, from any phone. */
  id: number;
  /** The text agreed to; null for an account that withdrew and had never agreed. */
  consentVersion: number | null;
  maySell: boolean;
  mayTrain: boolean;
  /** When Para took this answer, by its own clock. */
  recordedAt: number;
  isWithdrawn: boolean;
}

/** How far a phone's clock may be out before its answer is taken to be the older one. */
const CLOCK_SLACK_MS = 5 * 60_000;

const covers = (record: ConsentRecord, inForce: number): boolean =>
  !record.isWithdrawn && record.consentVersion !== null && record.consentVersion >= inForce;

/** Whether an account has agreed to the text in force, and whether Para holds that yes. */
export interface ConsentStanding {
  hasAgreed: boolean;
  isRecorded: boolean;
}

/** Where an account stands by the phone's copy and by Para's record, null when it is not known. */
export function consentStanding(
  kept: Agreement | null,
  record: ConsentRecord | null,
  inForce: number,
): ConsentStanding {
  if (record?.isWithdrawn) {
    // Only a yes given after seeing this withdrawal outlives it.
    const hasAgreed = kept !== null && kept.afterWithdrawal === record.id;
    return { hasAgreed, isRecorded: hasAgreed && kept.isRecorded };
  }
  const isCovered = record !== null && covers(record, inForce);
  return {
    hasAgreed: kept !== null || isCovered,
    isRecorded: kept?.isRecorded === true || isCovered,
  };
}

/**
 * What brings the phone's copy and Para's record together:
 * - `give`: the phone's yes goes to Para; `give-again`, one given after withdrawing.
 * - `adopt`: Para's answer replaces the phone's.
 * - `forget`: the account withdrew, so the phone's yes goes.
 * - `none`: there is nothing to do.
 */
export type ConsentSync = 'give' | 'give-again' | 'adopt' | 'forget' | 'none';

export function consentSync(
  kept: Agreement | null,
  record: ConsentRecord | null,
  inForce: number,
): ConsentSync {
  if (record?.isWithdrawn) {
    if (kept === null) return 'none';
    return !kept.isRecorded && kept.afterWithdrawal === record.id ? 'give-again' : 'forget';
  }
  if (record === null || !covers(record, inForce)) return kept === null ? 'none' : 'give';
  // Agreed on another phone too. The newer answer stands; when the clocks cannot tell, this one is
  // given as well, since Para then takes only a no from it (give_consent).
  const isNewer = kept !== null && record.recordedAt <= kept.agreedAt + CLOCK_SLACK_MS;
  return isNewer && !kept.isRecorded ? 'give' : 'adopt';
}
