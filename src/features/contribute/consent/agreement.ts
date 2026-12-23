import * as z from 'zod/mini';

/**
 * Where an account's agreement to a consent text is kept on the phone: under the text's version and
 * the account, so an answer to one text is never read as an answer to the next, nor one person's as
 * another's on a shared phone. Not `para.contribute.consent`, where the first consent screens kept
 * a phone-wide 'yes' that some phones still hold.
 */
export const agreementKey = (version: number, accountId: string): string =>
  `para.contributor-consent.${version}.${accountId}`;

const agreementSchema = z.object({
  agreedAt: z.number(),
  maySell: z.boolean(),
  mayTrain: z.boolean(),
  /** Whether Para holds it too. Until then no ride is sent under it. */
  isRecorded: z.boolean(),
  /** The withdrawal it was given in knowledge of (ConsentRecord.id), or null for none. */
  afterWithdrawal: z.nullable(z.number()),
});

/** A yes to the consent text, as the phone keeps it. */
export type Agreement = z.infer<typeof agreementSchema>;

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

/** `accountId`'s agreement to the text `version`, or null for none. */
export function readAgreement(version: number, accountId: string): Agreement | null {
  try {
    const raw = localStorage.getItem(agreementKey(version, accountId));
    return raw === null ? null : (agreementSchema.safeParse(JSON.parse(raw)).data ?? null);
  } catch {
    // Unreadable or refused storage is no agreement: the person can be asked again.
    return null;
  }
}
