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
  /** When it was agreed to, by Para's own clock; null when it never was. */
  agreedAt: number | null;
  /** When it was withdrawn, or null while it stands. */
  withdrawnAt: number | null;
}

/** Whether Para's record is a yes, still standing, to the text `inForce` or a later one. */
export const covers = (record: ConsentRecord, inForce: number): boolean =>
  record.withdrawnAt === null && record.consentVersion !== null && record.consentVersion >= inForce;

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
  if (record !== null && record.withdrawnAt !== null) {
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
  if (record !== null && record.withdrawnAt !== null) {
    if (kept === null) return 'none';
    return !kept.isRecorded && kept.afterWithdrawal === record.id ? 'give-again' : 'forget';
  }
  // An answer Para never had is always given, whatever else it holds by now: nobody can tell which
  // answer came last, and of one agreed to already Para takes only a no (give_consent).
  if (kept !== null && !kept.isRecorded) return 'give';
  if (record !== null && covers(record, inForce)) return 'adopt';
  return kept === null ? 'none' : 'give';
}
