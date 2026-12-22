import * as z from 'zod/mini';

import { ACCOUNT_CONSENT_VERSION, CONSENT_VERSION } from './consent-version';

/**
 * An account's agreement to a consent text, kept on the phone under the text's version and the
 * account: an answer to one text is never read as an answer to the next, nor one person's as
 * another's on a shared phone. Not `para.contribute.consent`, where the first consent screens kept
 * a phone-wide 'yes' that some phones still hold.
 */
const agreementKey = (version: number, accountId: string): string =>
  `para.contributor-consent.${version}.${accountId}`;

const agreementSchema = z.object({ agreedAt: z.number() });

/** Keeps that `accountId` agreed to the text `version`, at `agreedAt`. Throws if the phone refuses. */
export function keepAgreement(version: number, accountId: string, agreedAt: number): void {
  localStorage.setItem(agreementKey(version, accountId), JSON.stringify({ agreedAt }));
}

function isAgreementKept(version: number, accountId: string): boolean {
  try {
    const raw = localStorage.getItem(agreementKey(version, accountId));
    return raw !== null && agreementSchema.safeParse(JSON.parse(raw)).success;
  } catch {
    // Unreadable or refused storage is no agreement: the person can be asked again.
    return false;
  }
}

/**
 * The terms `accountId` has agreed to: those in force once its agreement to them is kept, else what
 * having an account agrees to.
 */
export function agreedVersion(accountId: string | null, inForce = CONSENT_VERSION): number {
  if (accountId !== null && isAgreementKept(inForce, accountId)) return inForce;
  return ACCOUNT_CONSENT_VERSION;
}
