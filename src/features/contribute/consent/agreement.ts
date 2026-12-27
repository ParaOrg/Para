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

const agreementSchema = z.object({
  agreedAt: z.number(),
  maySell: z.boolean(),
  mayTrain: z.boolean(),
});

type Agreement = z.infer<typeof agreementSchema>;

/** The two free choices beside the agreement: may be sold or licensed, may train machine learning. */
export type ConsentChoices = Pick<Agreement, 'maySell' | 'mayTrain'>;

/** Keeps that `accountId` agreed to the text `version`, and how. Throws if the phone refuses. */
export function keepAgreement(version: number, accountId: string, agreement: Agreement): void {
  localStorage.setItem(agreementKey(version, accountId), JSON.stringify(agreement));
}

/** Takes `accountId`'s agreement to the text `version` off the phone. Throws if the phone refuses. */
export function forgetAgreement(version: number, accountId: string): void {
  localStorage.removeItem(agreementKey(version, accountId));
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
